import { Hono } from 'hono'
import { getConnInfo } from '@hono/node-server/conninfo'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import { z } from 'zod'
import { AREAS, AURAS, normalizar, UFS, TIPOS_POST, type TipoPost } from '../../shared/dominio.ts'
import { type C, type Ctx, type Env, avisar, ler, logado, negar, segurar, texto } from '../contexto.ts'
import { cifrarSenha, conferirSenha, digerir, Limite, novoToken, SENHA_FANTASMA } from '../seguranca.ts'
import { ArquivoInvalido, GrandeDemais } from '../midia.ts'
import { pegarConversa } from './recados.ts'

export const COOKIE = 'trampee_sessao'
const VALIDADE = 60 * 86_400_000

const aura = z.enum(Object.keys(AURAS) as [string, ...string[]], 'Escolha a cor da sua aura.')
const area = z.enum(AREAS, 'Escolha uma área.')
const uf = z.enum(UFS, 'Escolha o estado.')
const cadastro = z.object({
  tipo: z.enum(['pessoa', 'empresa']),
  nome: texto('o nome', 2, 60),
  email: z.email('Confira o e-mail.').max(120),
  senha: z.string().min(8, 'A senha precisa de pelo menos 8 caracteres.').max(200),
  cargo: texto('o que você faz', 2, 60),
  cidade: texto('a cidade', 2, 60),
  uf, area, aura,
  interesses: z.array(area).max(8).default([]),
  habilidades: z.array(texto('a habilidade', 2, 30)).max(12).default([]),
})
const edicao = z.object({
  nome: texto('o nome', 2, 60),
  handle: z.string().trim().toLowerCase().regex(/^[a-z0-9](?:[a-z0-9._]{1,22})[a-z0-9]$/, 'O @ usa de 3 a 24 letras, números, ponto ou traço baixo.'),
  cargo: texto('o que você faz', 2, 60),
  cidade: texto('a cidade', 2, 60),
  bio: z.string().trim().max(300, 'Use até 300 letras na descrição.'),
  uf, area, aura, aberto: z.boolean(),
  interesses: z.array(area).max(8),
  habilidades: z.array(texto('a habilidade', 2, 30)).max(12, 'São até 12 habilidades.'),
  experiencias: z.array(z.object({
    id: z.number().int().optional(),
    titulo: texto('o cargo da experiência', 2, 60),
    lugar: texto('o lugar da experiência', 2, 60),
    inicio: z.string().regex(/^\d{4}(-\d{2})?$/, 'Preencha quando a experiência começou.'),
    fim: z.string().regex(/^\d{4}(-\d{2})?$/).nullable(),
  }).refine((e) => !e.fim || e.fim >= e.inicio, 'Uma experiência termina antes de começar. Confira as datas.')).max(20),
}).partial()

export function rotasConta(x: Ctx) {
  const { banco: b, consultas: q } = x
  const r = new Hono<Env>()
  const tentativas = new Limite(8, 10 * 60_000)
  const cadastros = new Limite(x.cadastrosPorHora, 3_600_000)

  function abrirSessao(c: C, usuarioId: number) {
    const token = novoToken()
    b.rodar('insert into sessoes (token, usuario_id, expira_em) values (?,?,?)', digerir(token), usuarioId, Date.now() + VALIDADE)
    const https = c.req.header('x-forwarded-proto') === 'https' || c.req.url.startsWith('https:')
    setCookie(c, COOKIE, token, { httpOnly: true, sameSite: 'Lax', secure: https, path: '/', maxAge: VALIDADE / 1000 })
    return c.json(q.eu(b.um('select * from usuarios where id = ?', usuarioId)!))
  }
  function handleLivre(nome: string) {
    const base = normalizar(nome).replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '').slice(0, 20).padEnd(3, '0')
    for (let i = 0; ; i++) {
      const h = i ? `${base}${i + 1}` : base
      if (!b.um('select 1 from usuarios where handle = ?', h)) return h
    }
  }
  function gravarHabilidades(id: number, nomes: string[]) {
    const unicas = new Map(nomes.map((n) => [normalizar(n), n] as const))
    const antigas = b.todos('select chave from habilidades where usuario_id = ?', id).map((h) => h.chave)
    for (const chave of antigas) if (!unicas.has(chave)) {
      b.rodar('delete from habilidades where usuario_id = ? and chave = ?', id, chave)
      b.rodar('delete from confirmacoes where usuario_id = ? and chave = ?', id, chave)
    }
    ;[...unicas].forEach(([chave, nome], i) =>
      b.rodar(`insert into habilidades (usuario_id, chave, nome, ordem) values (?,?,?,?)
        on conflict (usuario_id, chave) do update set nome = excluded.nome, ordem = excluded.ordem`, id, chave, nome, i))
  }

  r.get('/eu', (c) => {
    const u = c.get('usuario')
    return c.json({ eu: u ? q.eu(u) : null, demo: x.demo })
  })

  r.post('/cadastro', async (c) => {
    const d = await ler(c, cadastro)
    if (!cadastros.passou(ip(c))) negar(429, 'Muitos cadastros seguidos daqui. Tente mais tarde.')
    if (b.um('select 1 from usuarios where email = ?', d.email)) negar(409, 'Já existe uma conta com esse e-mail. Tente entrar.')
    const senha = await cifrarSenha(d.senha)
    const id = b.transacao(() => {
      const { id } = b.rodar(`insert into usuarios (tipo, handle, nome, email, senha, cargo, cidade, uf, area, interesses, aura, criado_em)
        values (?,?,?,?,?,?,?,?,?,?,?,?)`, d.tipo, handleLivre(d.nome), d.nome, d.email, senha, d.cargo, d.cidade, d.uf, d.area,
        JSON.stringify(d.interesses), d.aura, Date.now())
      gravarHabilidades(id, d.habilidades)
      return id
    })
    return abrirSessao(c, id)
  })

  r.post('/entrar', async (c) => {
    const d = await ler(c, z.object({ email: z.string().trim().max(120), senha: z.string().max(200) }))
    const chave = `${ip(c)}|${d.email.toLowerCase()}`
    if (!tentativas.passou(chave)) negar(429, 'Muitas tentativas. Espere 10 minutos e tente de novo.')
    const u = b.um('select * from usuarios where email = ?', d.email)
    const certa = await conferirSenha(d.senha, u?.senha ?? SENHA_FANTASMA)
    if (!u || !certa) negar(401, 'E-mail ou senha não conferem.')
    tentativas.limpar(chave)
    return abrirSessao(c, u!.id)
  })

  // Troca de conta na demonstração. Só alcança contas marcadas como demo.
  r.post('/demo/entrar', async (c) => {
    if (!x.demo) negar(404, 'Não encontramos o que você procurava.')
    const { handle } = await ler(c, z.object({ handle: z.string() }))
    const u = b.um('select id from usuarios where handle = ? and demo = 1', handle) ?? negar(404, 'Essa conta de demonstração não existe.')
    return abrirSessao(c, u.id)
  })

  r.get('/demo/contas', (c) => {
    if (!x.demo) negar(404, 'Não encontramos o que você procurava.')
    // Primeiro quem tem mais o que mostrar: vídeos, candidaturas e vagas.
    return c.json({ perfis: b.todos(`select u.* from usuarios u where u.demo = 1 order by u.handle in ('lucassilva.dev', 'growtech') desc,
      (select count(*) from posts where autor_id = u.id) * 2 + (select count(*) from candidaturas where usuario_id = u.id) + (select count(*) from vagas where empresa_id = u.id) desc, u.id`).map((u) => q.mini(u, null)) })
  })

  r.post('/sair', (c) => {
    const token = getCookie(c, COOKIE)
    if (token) b.rodar('delete from sessoes where token = ?', digerir(token))
    deleteCookie(c, COOKIE, { path: '/' })
    return c.json({ ok: true })
  })

  r.patch('/eu', async (c) => {
    const u = logado(c)
    const d = await ler(c, edicao)
    if (d.handle && d.handle !== u.handle && b.um('select 1 from usuarios where handle = ? and id <> ?', d.handle, u.id)) negar(409, 'Esse @ já é de outra pessoa.')
    b.transacao(() => {
      for (const campo of ['nome', 'handle', 'cargo', 'cidade', 'uf', 'bio', 'area', 'aura'] as const)
        if (d[campo] !== undefined) b.rodar(`update usuarios set ${campo} = ? where id = ?`, d[campo], u.id)
      if (d.aberto !== undefined) b.rodar('update usuarios set aberto = ? where id = ?', Number(d.aberto), u.id)
      if (d.interesses) b.rodar('update usuarios set interesses = ? where id = ?', JSON.stringify(d.interesses), u.id)
      if (d.habilidades) gravarHabilidades(u.id, d.habilidades)
      if (d.experiencias) {
        // Experiência confirmada por empresa não pode ser editada, só removida. Senão o selo não valeria nada.
        const ficam = new Set(d.experiencias.map((e) => e.id))
        for (const e of b.todos('select id, empresa_id from experiencias where usuario_id = ?', u.id))
          if (!ficam.has(e.id) || e.empresa_id == null) b.rodar('delete from experiencias where id = ?', e.id)
        for (const e of d.experiencias)
          if (!e.id || !b.um('select 1 from experiencias where id = ? and usuario_id = ?', e.id, u.id))
            b.rodar('insert into experiencias (usuario_id, titulo, lugar, inicio, fim) values (?,?,?,?,?)', u.id, e.titulo, e.lugar, e.inicio, e.fim)
      }
    })
    return c.json(q.eu(b.um('select * from usuarios where id = ?', u.id)!))
  })

  r.put('/eu/foto', async (c) => {
    const u = logado(c)
    segurar('envio', u.id)
    if (!c.req.raw.body) negar(400, 'A foto chegou vazia.')
    try {
      const temp = await x.midia.receber(c.req.raw.body!, 12 * 1024 * 1024, 'imagem')
      const foto = await x.midia.converterFoto(temp)
      b.rodar('update usuarios set foto = ? where id = ?', foto, u.id)
      await x.midia.apagar(temp, u.foto)
      return c.json({ foto })
    } catch (e) {
      if (e instanceof GrandeDemais) negar(413, 'A foto passa de 12 MB. Escolha uma menor.')
      if (e instanceof ArquivoInvalido) negar(400, 'Use uma foto em JPG, PNG ou WebP.')
      throw e
    }
  })

  r.delete('/eu', async (c) => {
    const u = logado(c)
    const { senha } = await ler(c, z.object({ senha: z.string() }))
    if (u.demo) negar(403, 'Esta é uma conta de demonstração e não pode ser apagada.')
    if (!(await conferirSenha(senha, u.senha))) negar(403, 'A senha não confere. Nada foi apagado.')
    const arquivos = b.todos('select video, poster from envios where usuario_id = ?', u.id)
    b.rodar('delete from usuarios where id = ?', u.id)
    await x.midia.apagar(u.foto, ...arquivos.flatMap((a) => [a.video, a.poster]))
    deleteCookie(c, COOKIE, { path: '/' })
    return c.json({ ok: true })
  })

  const alvo = (c: C) => b.um('select * from usuarios where handle = ?', c.req.param('handle') ?? '') ?? negar(404, 'Esse perfil não existe ou foi apagado.')

  r.get('/perfis/:handle', (c) => {
    const eu = c.get('usuario')?.id ?? null
    const u = alvo(c)
    if (eu && b.um('select 1 from bloqueios where usuario_id = ? and alvo_id = ?', u.id, eu)) negar(404, 'Esse perfil não existe ou foi apagado.')
    return c.json(q.perfil(u, eu))
  })
  r.get('/perfis/:handle/posts', (c) => {
    const eu = c.get('usuario')?.id ?? null
    const u = alvo(c)
    if (eu && q.bloqueado(eu, u.id)) return c.json([])
    return c.json(q.posts(b.todos('select id from posts where autor_id = ? order by criado_em desc limit 120', u.id).map((p) => p.id), eu))
  })
  r.get('/perfis/:handle/vagas', (c) => {
    const eu = c.get('usuario')?.id ?? null
    const u = alvo(c)
    if (eu && q.bloqueado(eu, u.id)) return c.json([])
    return c.json(b.todos('select * from vagas where empresa_id = ? and aberta = 1 order by criado_em desc', u.id).map((v) => q.vaga(v, eu)))
  })

  r.put('/perfis/:handle/seguir', (c) => {
    const eu = logado(c)
    const u = alvo(c)
    segurar('seguir', eu.id)
    if (u.id === eu.id) negar(400, 'Você já se acompanha todo dia.')
    if (q.bloqueado(eu.id, u.id)) negar(403, 'Não dá para seguir este perfil.')
    if (b.rodar('insert or ignore into seguindo values (?,?,?)', eu.id, u.id, Date.now()).mudou)
      avisar(x, u.id, 'seguiu', eu.id, `${eu.nome} começou a seguir você`, `/u/${eu.handle}`)
    return c.json({ euSigo: true })
  })
  r.delete('/perfis/:handle/seguir', (c) => {
    b.rodar('delete from seguindo where usuario_id = ? and alvo_id = ?', logado(c).id, alvo(c).id)
    return c.json({ euSigo: false })
  })
  // "Tenho interesse". Quando os dois tocam, é match: a conversa abre na hora.
  r.put('/perfis/:handle/interesse', async (c) => {
    const eu = logado(c)
    const u = alvo(c)
    const { postId } = await ler(c, z.object({ postId: z.number().int().positive().nullable().default(null) }))
    segurar('interesse', eu.id)
    if (u.id === eu.id) negar(400, 'Esse perfil é seu.')
    if (q.bloqueado(eu.id, u.id)) negar(403, 'Não dá para mostrar interesse neste perfil.')
    const post = postId && b.um('select id from posts where id = ? and autor_id = ?', postId, u.id)?.id || null
    const { mudou } = b.rodar('insert or ignore into interesses values (?,?,?,?)', eu.id, u.id, post, Date.now())
    const match = q.temInteresse(u.id, eu.id)
    let conversaId: number | null = null
    if (match) {
      conversaId = pegarConversa(b, eu.id, u.id)
      if (mudou) avisar(x, u.id, 'match', eu.id, `Deu match! Você e ${eu.nome} já podem conversar`, `/recados/${conversaId}`)
    } else if (mudou) avisar(x, u.id, 'interesse', eu.id, `${eu.nome} tem interesse em falar com você`, '/recados?aba=interesses')
    return c.json({ euQuero: true, match, conversaId })
  })
  r.delete('/perfis/:handle/interesse', (c) => {
    b.rodar('delete from interesses where de_id = ? and para_id = ?', logado(c).id, alvo(c).id)
    return c.json({ euQuero: false, match: false })
  })
  r.get('/interesses', (c) => {
    const eu = logado(c).id
    const ler_ = (k: any, outro: number) => {
      const post = k.post_id ? q.post(k.post_id, eu) : null
      return {
        quem: q.miniPorId(outro, eu), criadoEm: k.criado_em, post: post ? { id: post.id, poster: post.poster, gancho: post.gancho } : null,
        conversaId: b.um('select id from conversas where a_id = ? and b_id = ?', Math.min(eu, outro), Math.max(eu, outro))?.id ?? null,
      }
    }
    const livres = (k: any) => !q.bloqueado(k.de_id, k.para_id)
    const recebidos = b.todos('select * from interesses where para_id = ? order by criado_em desc limit 200', eu).filter(livres).map((k) => ler_(k, k.de_id))
    const enviados = b.todos('select * from interesses where de_id = ? order by criado_em desc limit 200', eu).filter(livres).map((k) => ler_(k, k.para_id))
    return c.json({ matches: recebidos.filter((i) => i.quem.match), recebidos: recebidos.filter((i) => !i.quem.match), enviados: enviados.filter((i) => !i.quem.match) })
  })
  r.put('/perfis/:handle/bloquear', (c) => {
    const eu = logado(c)
    const u = alvo(c)
    if (u.id === eu.id) negar(400, 'Não dá para bloquear você mesmo.')
    b.transacao(() => {
      b.rodar('insert or ignore into bloqueios values (?,?)', eu.id, u.id)
      b.rodar('delete from seguindo where (usuario_id = ?1 and alvo_id = ?2) or (usuario_id = ?2 and alvo_id = ?1)', eu.id, u.id)
      b.rodar('delete from interesses where (de_id = ?1 and para_id = ?2) or (de_id = ?2 and para_id = ?1)', eu.id, u.id)
    })
    return c.json({ euBloqueei: true })
  })
  r.delete('/perfis/:handle/bloquear', (c) => {
    b.rodar('delete from bloqueios where usuario_id = ? and alvo_id = ?', logado(c).id, alvo(c).id)
    return c.json({ euBloqueei: false })
  })

  r.on(['PUT', 'DELETE'], '/perfis/:handle/habilidades/:nome', (c) => {
    const eu = logado(c)
    const u = alvo(c)
    const chave = normalizar(c.req.param('nome') ?? '')
    const h = b.um('select nome from habilidades where usuario_id = ? and chave = ?', u.id, chave) ?? negar(404, 'Essa habilidade saiu do perfil.')
    if (u.id === eu.id) negar(400, 'Quem confirma sua habilidade são os outros.')
    if (q.bloqueado(eu.id, u.id)) negar(403, 'Não dá para confirmar habilidades deste perfil.')
    if (c.req.method === 'PUT') {
      if (b.rodar('insert or ignore into confirmacoes values (?,?,?)', u.id, chave, eu.id).mudou)
        avisar(x, u.id, 'confirmou', eu.id, `${eu.nome} confirmou que você manda bem em ${h.nome}`, `/u/${u.handle}`)
    } else b.rodar('delete from confirmacoes where usuario_id = ? and chave = ? and por_id = ?', u.id, chave, eu.id)
    return c.json({ ok: true })
  })

  r.get('/salvos', (c) => {
    const eu = logado(c)
    return c.json(q.posts(b.todos('select post_id id from salvos where usuario_id = ? order by criado_em desc limit 120', eu.id).map((p) => p.id), eu.id))
  })

  /** Capa e total de cada categoria de Explorar. */
  const capas = (eu: number | null) => Object.fromEntries((Object.keys(TIPOS_POST) as TipoPost[]).map((tipo) => {
    const ids = q.candidatosDoFeed(eu, 'voce', tipo).map((p) => p.id)
    return [tipo, { total: ids.length, poster: ids.length ? q.post(Math.max(...ids), eu)?.poster ?? null : null }]
  }))

  r.get('/busca', (c) => {
    const eu = c.get('usuario')?.id ?? null
    const termo = normalizar(c.req.query('q') ?? '')
    if (termo.length < 2) {
      // Busca vazia: gente e empresas para conhecer, começando pela área de quem procura.
      const area = c.get('usuario')?.area ?? ''
      const gente = b.todos(`select u.*, (select count(*) from seguindo s where s.alvo_id = u.id) n from usuarios u
        where u.id <> ?1 and exists(select 1 from posts p where p.autor_id = u.id)
          and not exists(select 1 from seguindo s where s.usuario_id = ?1 and s.alvo_id = u.id)
        order by u.area = ?2 desc, n desc, u.id limit 30`, eu ?? 0, area)
      return c.json({ perfis: gente.filter((u) => !(eu && q.bloqueado(eu, u.id))).slice(0, 8).map((u) => q.mini(u, eu)), posts: [], categorias: capas(eu) })
    }
    const bate = (...campos: string[]) => termo.split(' ').every((t) => campos.some((f) => normalizar(f).includes(t)))
    const perfis = b.todos('select * from usuarios order by id desc limit 3000')
      .filter((u) => bate(u.nome, u.handle, u.cargo, u.area, u.cidade, q.habilidadesDe(u.id).join(' ')) && !(eu && q.bloqueado(eu, u.id)))
      .slice(0, 20).map((u) => q.mini(u, eu))
    const ids = q.candidatosDoFeed(eu, 'voce').map((p) => p.id)
    const posts = q.posts(ids, eu).filter((p) => bate(p.legenda, p.gancho, p.area, p.tags.join(' '), p.autor.nome, p.vaga?.titulo ?? '')).slice(0, 24)
    return c.json({ perfis, posts })
  })

  return r
}

function ip(c: C) {
  try {
    return getConnInfo(c).remote.address ?? 'local'
  } catch {
    return 'local' // nos testes não existe conexão de verdade
  }
}
