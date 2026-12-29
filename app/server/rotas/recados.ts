import { Hono } from 'hono'
import { streamSSE } from 'hono/streaming'
import { z } from 'zod'
import type { Banco, Linha } from '../banco.ts'
import { type Ctx, type Env, ler, logado, negar, numero, segurar, texto } from '../contexto.ts'

export function pegarConversa(b: Banco, um: number, outro: number, vagaId: number | null = null): number {
  const [a, z] = um < outro ? [um, outro] : [outro, um]
  const ja = b.um('select id from conversas where a_id = ? and b_id = ?', a, z)
  if (ja) {
    if (vagaId) b.rodar('update conversas set vaga_id = ? where id = ?', vagaId, ja.id)
    return ja.id
  }
  return b.rodar('insert into conversas (a_id, b_id, vaga_id, criado_em) values (?,?,?,?)', a, z, vagaId, Date.now()).id
}

export function mandarMensagem(x: Ctx, conversaId: number, autor: Linha, conteudo: string) {
  const c = x.banco.um('select * from conversas where id = ?', conversaId)!
  const agora = Date.now()
  const { id } = x.banco.rodar('insert into mensagens (conversa_id, autor_id, texto, criado_em) values (?,?,?,?)', conversaId, autor.id, conteudo, agora)
  const outro = c.a_id === autor.id ? c.b_id : c.a_id
  x.aoVivo.mandar(outro, 'mensagem', { conversaId, de: autor.nome, mensagem: { id, texto: conteudo, criadoEm: agora, minha: false } })
  return { id, texto: conteudo, criadoEm: agora, minha: true }
}

export function rotasRecados(x: Ctx) {
  const { banco: b, consultas: q } = x
  const r = new Hono<Env>()
  const minha = (id: number, eu: number) => b.um('select * from conversas where id = ?1 and (a_id = ?2 or b_id = ?2)', id, eu) ?? negar(404, 'Essa conversa não existe.')
  const outroDe = (c: Linha, eu: number): number => (c.a_id === eu ? c.b_id : c.a_id)

  const resumo = (c: Linha, eu: number) => {
    const ultima = b.um('select * from mensagens where conversa_id = ? order by id desc limit 1', c.id)
    return {
      id: c.id, com: q.miniPorId(outroDe(c, eu), eu),
      ultima: ultima?.texto ?? '', ultimaEm: ultima?.criado_em ?? c.criado_em, minha: ultima?.autor_id === eu,
      naoLidas: b.um('select count(*) n from mensagens where conversa_id = ? and autor_id <> ? and id > ?', c.id, eu, c.a_id === eu ? c.a_leu : c.b_leu)!.n,
      assunto: c.vaga_id ? b.um('select titulo from vagas where id = ?', c.vaga_id)?.titulo ?? null : null,
    }
  }
  const marcarLida = (c: Linha, eu: number) =>
    b.rodar(`update conversas set ${c.a_id === eu ? 'a_leu' : 'b_leu'} = (select coalesce(max(id), 0) from mensagens where conversa_id = ?1) where id = ?1`, c.id)

  r.get('/conversas', (c) => {
    const eu = logado(c).id
    return c.json(b.todos('select * from conversas where a_id = ?1 or b_id = ?1', eu)
      .filter((k) => !q.bloqueado(k.a_id, k.b_id)).map((k) => resumo(k, eu)).sort((a, z) => z.ultimaEm - a.ultimaEm))
  })
  r.post('/conversas', async (c) => {
    const u = logado(c)
    const { handle } = await ler(c, z.object({ handle: z.string() }))
    const alvo = b.um('select id from usuarios where handle = ?', handle) ?? negar(404, 'Esse perfil não existe ou foi apagado.')
    if (!q.podeConversar(u.id, alvo.id)) negar(403, 'A conversa abre com match, quando vocês dois se seguem ou quando a empresa chama.')
    return c.json({ id: pegarConversa(b, u.id, alvo.id) })
  })
  r.get('/conversas/:id', (c) => {
    const eu = logado(c).id
    const k = minha(numero(c), eu)
    marcarLida(k, eu)
    const vaga = k.vaga_id ? b.um('select * from vagas where id = ?', k.vaga_id) : null
    const mensagens = b.todos('select * from (select * from mensagens where conversa_id = ? order by id desc limit 300) order by id', k.id)
      .map((m) => ({ id: m.id, texto: m.texto, criadoEm: m.criado_em, minha: m.autor_id === eu }))
    return c.json({ ...resumo(k, eu), naoLidas: 0, vaga: vaga ? q.vaga(vaga, eu) : null, mensagens })
  })
  r.post('/conversas/:id/mensagens', async (c) => {
    const u = logado(c)
    const k = minha(numero(c), u.id)
    const d = await ler(c, z.object({ texto: texto('a mensagem', 1, 2000) }))
    segurar('mensagem', u.id)
    if (q.bloqueado(k.a_id, k.b_id)) negar(403, 'Esta conversa foi encerrada.')
    const m = mandarMensagem(x, k.id, u, d.texto)
    marcarLida(k, u.id)
    return c.json(m, 201)
  })
  r.post('/conversas/:id/lida', (c) => {
    const eu = logado(c).id
    marcarLida(minha(numero(c), eu), eu)
    return c.json({ ok: true })
  })

  r.get('/avisos', (c) => {
    const eu = logado(c).id
    return c.json(b.todos('select * from avisos where usuario_id = ? order by criado_em desc limit 100', eu).map((a) => ({
      id: a.id, tipo: a.tipo, texto: a.texto, link: a.link, criadoEm: a.criado_em, lido: !!a.lido, de: a.de_id ? q.miniPorId(a.de_id, eu) : null,
    })))
  })
  r.post('/avisos/lidos', (c) => {
    b.rodar('update avisos set lido = 1 where usuario_id = ? and lido = 0', logado(c).id)
    return c.json({ ok: true })
  })

  r.get('/eventos', (c) => {
    const u = logado(c)
    return streamSSE(c, async (s) => {
      let aberto = true
      const desligar = x.aoVivo.ligar(u.id, (event, dados) => { s.writeSSE({ event, data: JSON.stringify(dados) }).catch(() => {}) })
      s.onAbort(() => { aberto = false; desligar() })
      await s.writeSSE({ event: 'pronto', data: '{}' })
      while (aberto) {
        await s.sleep(25_000)
        if (aberto) await s.writeSSE({ event: 'pulso', data: '{}' })
      }
    })
  })

  return r
}
