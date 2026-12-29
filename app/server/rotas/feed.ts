import { Hono } from 'hono'
import { randomUUID } from 'node:crypto'
import { rm } from 'node:fs/promises'
import { z } from 'zod'
import { AREAS, MOTIVOS_DENUNCIA, TAMANHO_MAXIMO_VIDEO, TIPOS_POST, type TipoPost } from '../../shared/dominio.ts'
import { montarFeed } from '../algoritmo.ts'
import { type Ctx, type Env, avisar, ler, logado, negar, numero, segurar, texto } from '../contexto.ts'
import { ArquivoInvalido, GrandeDemais } from '../midia.ts'

const TIPOS = Object.keys(TIPOS_POST) as [TipoPost, ...TipoPost[]]
const novoPost = z.object({
  envioId: z.uuid('O vídeo não terminou de subir.'),
  tipo: z.enum(TIPOS),
  legenda: z.string().trim().max(500, 'Use até 500 letras na legenda.'),
  gancho: z.string().trim().max(60, 'Use até 60 letras no texto do vídeo.').default(''),
  tags: z.array(texto('a habilidade', 2, 30)).max(5, 'São até 5 habilidades por vídeo.').default([]),
  area: z.enum(AREAS, 'Escolha a área do vídeo.'),
  vagaId: z.number().int().nullable().default(null),
  valor: z.number().int('Use valores sem centavos.').min(1).max(1_000_000, 'Confira o valor do freela.').nullable().default(null),
})

export function rotasFeed(x: Ctx) {
  const { banco: b, consultas: q } = x
  const r = new Hono<Env>()

  r.get('/feed', (c) => {
    const u = c.get('usuario')
    const aba = z.enum(['voce', 'vagas', 'seguindo']).catch('voce').parse(c.req.query('aba'))
    if (aba === 'seguindo') logado(c)
    const excluir = new Set((c.req.query('excluir') ?? '').split(',').map(Number).filter(Boolean))
    const tipo = z.enum(TIPOS).nullable().catch(null).parse(c.req.query('tipo') ?? null)
    let pool = q.candidatosDoFeed(u?.id ?? null, aba, tipo)
    const novos = pool.filter((p) => !excluir.has(p.id))
    // Acabou o que há de novo na sessão: recomeça, com o já visto pesando menos.
    const deuAVolta = novos.length === 0 && pool.length > 0
    if (!deuAVolta) pool = novos
    const quantos = 8
    const escolhidos = aba === 'seguindo'
      ? pool.slice(0, quantos).map((p) => ({ c: p, motivo: `Você segue ${p.autorNome}` }))
      : montarFeed(pool, q.gosto(u), {
          agora: Date.now(), quantos, misturar: aba === 'voce' && !tipo,
          autoresAntes: [Number(c.req.query('ultimoAutor')) || 0],
        })
    return c.json({ posts: escolhidos.map((p) => q.post(p.c.id, u?.id ?? null, p.motivo)).filter(Boolean), deuAVolta })
  })

  r.get('/posts/:id', (c) => {
    const eu = c.get('usuario')?.id ?? null
    const p = q.post(numero(c), eu)
    if (!p || (eu && q.bloqueado(eu, p.autor.id))) negar(404, 'Esse vídeo não existe mais.')
    return c.json(p)
  })

  r.get('/posts/:id/parecidos', (c) => c.json(q.parecidos(numero(c), c.get('usuario')?.id ?? null)))

  r.post('/envios', async (c) => {
    const u = logado(c)
    segurar('envio', u.id)
    if (!c.req.raw.body) negar(400, 'O vídeo chegou vazio.')
    if (Number(c.req.header('content-length') ?? 0) > TAMANHO_MAXIMO_VIDEO) negar(413, 'O vídeo passa de 200 MB. Corte um pedaço e tente de novo.')
    let temp: string
    try {
      temp = await x.midia.receber(c.req.raw.body!, TAMANHO_MAXIMO_VIDEO, 'video')
    } catch (e) {
      if (e instanceof GrandeDemais) negar(413, 'O vídeo passa de 200 MB. Corte um pedaço e tente de novo.')
      if (e instanceof ArquivoInvalido) negar(400, 'Esse arquivo não é um vídeo que a gente consiga abrir. Use MP4, MOV ou WebM.')
      throw e
    }
    const id = randomUUID()
    b.rodar('insert into envios (id, usuario_id, criado_em) values (?,?,?)', id, u.id, Date.now())
    x.midia.enfileirar(async () => {
      try {
        const m = await x.midia.converterVideo(temp, id)
        const { mudou } = b.rodar(`update envios set status = 'pronto', video = ?, poster = ?, duracao = ?, mudo = ? where id = ?`, m.video, m.poster, m.duracao, Number(m.mudo), id)
        if (!mudou) await x.midia.apagar(m.video, m.poster)
      } catch (e) {
        console.error('[vídeo] falhou', id, (e as Error).message)
        b.rodar(`update envios set status = 'erro', erro = ? where id = ?`, (e as Error).message.slice(0, 500), id)
      } finally {
        await rm(temp, { force: true }).catch(() => {})
        x.aoVivo.mandar(u.id, 'envio', b.um(`select e.id, e.status, e.poster, e.video, p.id postId from envios e left join posts p on p.envio_id = e.id where e.id = ?`, id) ?? {})
      }
    })
    return c.json({ id })
  })
  r.get('/envios/:id', (c) => {
    const e = b.um('select id, status, video, poster from envios where id = ? and usuario_id = ?', c.req.param('id'), logado(c).id)
    return c.json(e ?? negar(404, 'Esse envio não existe.'))
  })

  r.post('/posts', async (c) => {
    const u = logado(c)
    const d = await ler(c, novoPost)
    const envio = b.um('select * from envios where id = ? and usuario_id = ?', d.envioId, u.id) ?? negar(404, 'O vídeo não terminou de subir. Tente de novo.')
    if (envio.status === 'erro') negar(400, 'Não conseguimos abrir esse vídeo. Escolha outro.')
    if (b.um('select 1 from posts where envio_id = ?', d.envioId)) negar(409, 'Esse vídeo já foi publicado.')
    if (d.tipo === 'vaga') {
      if (u.tipo !== 'empresa') negar(403, 'Só empresa publica vaga.')
      if (!d.vagaId || !b.um('select 1 from vagas where id = ? and empresa_id = ? and aberta = 1', d.vagaId, u.id)) negar(400, 'Escolha qual vaga este vídeo divulga.')
    }
    if (d.tipo === 'freela' && !d.valor) negar(400, 'Freela aqui também entra com valor. Diga quanto paga.')
    if (d.tipo === 'pitch' && u.tipo !== 'pessoa') negar(400, 'Esse tipo de vídeo é para quem procura trabalho.')
    const { id } = b.rodar('insert into posts (autor_id, envio_id, tipo, legenda, gancho, tags, area, vaga_id, valor, criado_em) values (?,?,?,?,?,?,?,?,?,?)',
      u.id, d.envioId, d.tipo, d.legenda, d.gancho, JSON.stringify([...new Set(d.tags)]), d.area, d.tipo === 'vaga' ? d.vagaId : null, d.tipo === 'freela' ? d.valor : null, Date.now())
    return c.json(q.post(id, u.id), 201)
  })
  r.delete('/posts/:id', async (c) => {
    const p = b.um('select p.id, e.id envio, e.video, e.poster from posts p join envios e on e.id = p.envio_id where p.id = ? and p.autor_id = ?', numero(c), logado(c).id)
      ?? negar(404, 'Esse vídeo não existe ou não é seu.')
    b.rodar('delete from envios where id = ?', p.envio)
    await x.midia.apagar(p.video, p.poster)
    return c.json({ ok: true })
  })

  const existe = (id: number) => b.um('select p.id, p.autor_id, p.legenda, p.gancho from posts p where p.id = ?', id) ?? negar(404, 'Esse vídeo não existe mais.')

  r.post('/posts/:id/visto', async (c) => {
    const p = existe(numero(c))
    const u = c.get('usuario')
    const d = await ler(c, z.object({ ms: z.number().int().min(0).max(3_600_000), completo: z.boolean() }))
    // Passar voando não conta como view, mas conta como sinal de que não interessou.
    if (p.autor_id !== u?.id && (u || d.ms >= 1500)) b.rodar('insert into vistas (post_id, usuario_id, ms, completo, criado_em) values (?,?,?,?,?)', p.id, u?.id ?? null, d.ms, Number(d.completo), Date.now())
    return c.json({ ok: true })
  })

  r.put('/posts/:id/curtir', (c) => {
    const u = logado(c)
    const p = existe(numero(c))
    if (q.bloqueado(u.id, p.autor_id)) negar(403, 'Não dá para interagir com este vídeo.')
    if (b.rodar('insert or ignore into curtidas values (?,?,?)', p.id, u.id, Date.now()).mudou)
      avisar(x, p.autor_id, 'curtiu', u.id, `${u.nome} curtiu seu vídeo`, `/v/${p.id}`)
    return c.json({ ok: true })
  })
  r.delete('/posts/:id/curtir', (c) => {
    b.rodar('delete from curtidas where post_id = ? and usuario_id = ?', numero(c), logado(c).id)
    return c.json({ ok: true })
  })
  r.put('/posts/:id/salvar', (c) => {
    const u = logado(c)
    b.rodar('insert or ignore into salvos values (?,?,?)', existe(numero(c)).id, u.id, Date.now())
    return c.json({ ok: true })
  })
  r.delete('/posts/:id/salvar', (c) => {
    b.rodar('delete from salvos where post_id = ? and usuario_id = ?', numero(c), logado(c).id)
    return c.json({ ok: true })
  })

  const comentario = (k: any, eu: number | null) => ({ id: k.id, texto: k.texto, criadoEm: k.criado_em, autor: q.miniPorId(k.usuario_id, eu), meu: k.usuario_id === eu })
  r.get('/posts/:id/comentarios', (c) => {
    const eu = c.get('usuario')?.id ?? null
    return c.json(b.todos('select * from comentarios where post_id = ? order by criado_em desc limit 200', numero(c))
      .filter((k) => !eu || !q.bloqueado(eu, k.usuario_id)).map((k) => comentario(k, eu)))
  })
  r.post('/posts/:id/comentarios', async (c) => {
    const u = logado(c)
    const p = existe(numero(c))
    const d = await ler(c, z.object({ texto: texto('o comentário', 1, 400) }))
    segurar('comentario', u.id)
    if (q.bloqueado(u.id, p.autor_id)) negar(403, 'Não dá para interagir com este vídeo.')
    const { id } = b.rodar('insert into comentarios (post_id, usuario_id, texto, criado_em) values (?,?,?,?)', p.id, u.id, d.texto, Date.now())
    avisar(x, p.autor_id, 'comentou', u.id, `${u.nome} comentou: ${d.texto.slice(0, 80)}`, `/v/${p.id}`)
    return c.json(comentario(b.um('select * from comentarios where id = ?', id), u.id), 201)
  })
  r.delete('/comentarios/:id', (c) => {
    const u = logado(c)
    // Apaga quem escreveu ou o dono do vídeo.
    const { mudou } = b.rodar(`delete from comentarios where id = ?1 and (usuario_id = ?2
      or exists (select 1 from posts p where p.id = post_id and p.autor_id = ?2))`, numero(c), u.id)
    if (!mudou) negar(404, 'Esse comentário não existe ou não é seu.')
    return c.json({ ok: true })
  })

  r.post('/posts/:id/denunciar', async (c) => {
    const u = logado(c)
    const p = existe(numero(c))
    const { motivo } = await ler(c, z.object({ motivo: z.enum(MOTIVOS_DENUNCIA, 'Escolha um motivo.') }))
    b.rodar('insert or ignore into denuncias (post_id, por_id, motivo, criado_em) values (?,?,?,?)', p.id, u.id, motivo, Date.now())
    return c.json({ ok: true })
  })

  return r
}
