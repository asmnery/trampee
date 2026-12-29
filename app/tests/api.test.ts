import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { criarApp } from '../server/app.ts'
import { Banco } from '../server/banco.ts'
import { Midia } from '../server/midia.ts'
import { prepararDemo } from '../server/semente.ts'

const pasta = mkdtempSync(join(tmpdir(), 'trampee-teste-'))
const banco = new Banco(':memory:')
const midia = new Midia(pasta, join(pasta, 'demo'))
const { app } = criarApp({ banco, midia, demo: false, cadastrosPorHora: 1000 })
before(() => midia.preparar())
after(() => { banco.fechar(); rmSync(pasta, { recursive: true, force: true }) })

class Pessoa {
  cookie = ''
  eu: any
  async pedir(metodo: string, url: string, corpo?: unknown, cab: Record<string, string> = {}) {
    const bruto = corpo instanceof Uint8Array
    const r = await app.request(`http://trampee.test/api${url}`, {
      method: metodo, body: corpo === undefined ? undefined : bruto ? (corpo as any) : JSON.stringify(corpo),
      headers: { host: 'trampee.test', ...(this.cookie ? { cookie: this.cookie } : {}), ...cab },
    })
    const novo = r.headers.get('set-cookie')
    if (novo) this.cookie = novo.split(';')[0]
    return { status: r.status, d: (await r.json()) as any, cab: r.headers }
  }
}
let conta = 0
async function criar(tipo: 'pessoa' | 'empresa', extra: object = {}) {
  const p = new Pessoa()
  const r = await p.pedir('POST', '/cadastro', {
    tipo, nome: `${tipo} ${++conta}`, email: `c${conta}@teste.invalid`, senha: 'senha-de-teste', cargo: 'Soldador', cidade: 'Recife', uf: 'PE', area: 'Indústria', aura: 'azul', ...extra,
  })
  assert.equal(r.status, 200, JSON.stringify(r.d))
  p.eu = r.d
  return p
}
const VAGA = {
  titulo: 'Soldador', area: 'Indústria', cidade: 'Recife', uf: 'PE', modelo: 'Presencial', contrato: 'CLT', salarioMin: 4000, salarioMax: 5000, periodo: 'mes',
  descricao: 'Solda de tubulação em oficina coberta, turno do dia.', requisitos: [], beneficios: [], habilidades: ['Solda TIG'], prazoResposta: 3, vagas: 1,
}
const abrirVaga = async (e: Pessoa, extra: object = {}) => (await e.pedir('POST', '/vagas', { ...VAGA, ...extra })).d

function postar(autor: Pessoa, extra: { tipo?: string; vaga?: number } = {}) {
  const envio = crypto.randomUUID()
  banco.rodar(`insert into envios (id, usuario_id, status, video, poster, duracao, criado_em) values (?,?,'pronto','/midia/u/x.mp4','/midia/u/x.jpg',10,?)`, envio, autor.eu.id, Date.now())
  return banco.rodar('insert into posts (autor_id, envio_id, tipo, area, vaga_id, criado_em) values (?,?,?,?,?,?)', autor.eu.id, envio, extra.tipo ?? 'oficio', 'Indústria', extra.vaga ?? null, Date.now()).id
}

test('cadastro, saída, entrada e senha errada', async () => {
  const p = await criar('pessoa', { nome: 'João Ávila' })
  assert.equal(p.eu.handle, 'joao.avila')
  assert.equal((await criar('pessoa', { nome: 'João Ávila' })).eu.handle, 'joao.avila2')
  assert.equal((await p.pedir('GET', '/eu')).d.eu.nome, 'João Ávila')
  await p.pedir('POST', '/sair')
  assert.equal((await p.pedir('GET', '/eu')).d.eu, null)
  const email = `c${conta - 1}@teste.invalid`
  assert.equal((await p.pedir('POST', '/entrar', { email, senha: 'errada' })).status, 401)
  assert.equal((await p.pedir('POST', '/entrar', { email, senha: 'senha-de-teste' })).status, 200)
  const linha = banco.um('select senha from usuarios where id = ?', p.eu.id)!
  assert.ok(!linha.senha.includes('senha-de-teste'))
})

test('muitas tentativas de senha travam', async () => {
  const p = new Pessoa()
  let status = 0
  for (let i = 0; i < 9; i++) status = (await p.pedir('POST', '/entrar', { email: 'alvo@teste.invalid', senha: 'x' })).status
  assert.equal(status, 429)
})

test('pedido vindo de outro site é recusado', async () => {
  const p = await criar('pessoa')
  assert.equal((await p.pedir('PATCH', '/eu', { nome: 'Invadido' }, { origin: 'http://golpe.test' })).status, 403)
  assert.equal((await p.pedir('PATCH', '/eu', { nome: 'Certo Agora' }, { origin: 'http://trampee.test' })).status, 200)
})

test('entrada de demonstração não existe fora do modo demo', async () => {
  assert.equal((await new Pessoa().pedir('POST', '/demo/entrar', { handle: 'joao.avila' })).status, 404)
})

test('vaga sem salário não publica, e pessoa não publica vaga', async () => {
  const e = await criar('empresa')
  const { salarioMin: _, ...sem } = VAGA
  const r = await e.pedir('POST', '/vagas', sem)
  assert.equal(r.status, 400)
  assert.match(r.d.erro, /salário/)
  assert.equal((await e.pedir('POST', '/vagas', { ...VAGA, salarioMin: 0 })).status, 400)
  assert.equal((await e.pedir('POST', '/vagas', { ...VAGA, salarioMax: 3000 })).status, 400)
  assert.equal((await e.pedir('POST', '/vagas', { ...VAGA, salarioMin: 1000, salarioMax: 9000 })).status, 400)
  assert.equal((await (await criar('pessoa')).pedir('POST', '/vagas', VAGA)).status, 403)
})

test('caminho completo: mostrar interesse na vaga, conversar, contratar e ganhar experiência confirmada', async () => {
  const e = await criar('empresa', { nome: 'Oficina Boa' })
  const p = await criar('pessoa', { habilidades: ['solda tig'] })
  const v = await abrirVaga(e)
  assert.deepEqual((await p.pedir('GET', `/vagas/${v.id}`)).d.combinam, ['Solda TIG'])
  assert.equal((await p.pedir('POST', `/vagas/${v.id}/candidatar`, {})).status, 201)
  assert.equal((await p.pedir('POST', `/vagas/${v.id}/candidatar`, {})).status, 409)
  assert.equal((await e.pedir('GET', '/avisos')).d[0].tipo, 'candidatura')

  const { candidatos } = (await e.pedir('GET', `/vagas/${v.id}/candidatos`)).d
  const k = candidatos[0].id
  assert.deepEqual(candidatos[0].combinam, ['Solda TIG'])
  const mudar = (status: string, extra = {}) => e.pedir('POST', `/candidaturas/${k}/status`, { status, ...extra })
  assert.equal((await mudar('contratada')).status, 409, 'não pula etapa')
  assert.equal((await mudar('recusada')).status, 400, 'recusa exige motivo')
  assert.equal((await mudar('vista')).d.status, 'vista')
  assert.equal((await mudar('conversa', { mensagem: 'Bora conversar?' })).d.status, 'conversa')

  const conversa = (await p.pedir('GET', '/conversas')).d[0]
  assert.equal(conversa.ultima, 'Bora conversar?')
  assert.equal(conversa.naoLidas, 1)
  assert.equal((await p.pedir('GET', '/eu')).d.eu.mensagens, 1)
  await p.pedir('GET', `/conversas/${conversa.id}`)
  assert.equal((await p.pedir('GET', '/eu')).d.eu.mensagens, 0)

  assert.equal((await mudar('contratada')).status, 200)
  const exp = (await p.pedir('GET', `/perfis/${p.eu.handle}`)).d.experiencias[0]
  assert.equal(exp.lugar, 'Oficina Boa')
  assert.equal(exp.verificada, true)
  // Tentar reescrever a experiência confirmada não muda nada.
  await p.pedir('PATCH', '/eu', { experiencias: [{ id: exp.id, titulo: 'Diretor Geral', lugar: 'Oficina Boa', inicio: '2020', fim: null }] })
  const depois = (await p.pedir('GET', `/perfis/${p.eu.handle}`)).d.experiencias
  assert.equal(depois.length, 1)
  assert.equal(depois[0].titulo, 'Soldador')
  assert.equal((await e.pedir('GET', `/perfis/${e.eu.handle}`)).d.taxaResposta, 100)
})

test('taxa de resposta cai quando o prazo vence, e quem desiste não conta', async () => {
  const e = await criar('empresa')
  const v = await abrirVaga(e)
  const [a, b, c] = [await criar('pessoa'), await criar('pessoa'), await criar('pessoa')]
  for (const p of [a, b, c]) await p.pedir('POST', `/vagas/${v.id}/candidatar`, {})
  const taxa = async () => (await a.pedir('GET', `/perfis/${e.eu.handle}`)).d.taxaResposta
  assert.equal(await taxa(), null, 'ainda ninguém venceu')
  const { candidatos } = (await e.pedir('GET', `/vagas/${v.id}/candidatos`)).d
  await e.pedir('POST', `/candidaturas/${candidatos.find((k: any) => k.pessoa.id === a.eu.id).id}/status`, { status: 'recusada', motivo: 'A vaga foi preenchida' })
  await c.pedir('DELETE', `/vagas/${v.id}/candidatar`)
  banco.rodar('update candidaturas set prazo = 1 where vaga_id = ? and usuario_id <> ?', v.id, a.eu.id)
  assert.equal(await taxa(), 50)
  const minha = (await b.pedir('GET', '/candidaturas')).d[0]
  assert.equal(minha.atrasada, true)
})

test('uma empresa não enxerga nem mexe nos candidatos de outra', async () => {
  const [e, outra, p] = [await criar('empresa'), await criar('empresa'), await criar('pessoa')]
  const v = await abrirVaga(e)
  await p.pedir('POST', `/vagas/${v.id}/candidatar`, {})
  assert.equal((await outra.pedir('GET', `/vagas/${v.id}/candidatos`)).status, 404)
  assert.equal((await p.pedir('GET', `/vagas/${v.id}/candidatos`)).status, 404)
  const k = banco.um('select id from candidaturas where vaga_id = ?', v.id)!.id
  assert.equal((await outra.pedir('POST', `/candidaturas/${k}/status`, { status: 'vista' })).status, 404)
  assert.equal((await outra.pedir('PATCH', `/vagas/${v.id}`, { aberta: false })).status, 404)
})

test('conversa fria é barrada; quando os dois se seguem, abre; de fora ninguém lê', async () => {
  const [a, b, c] = [await criar('pessoa'), await criar('pessoa'), await criar('pessoa')]
  const abrir = () => a.pedir('POST', '/conversas', { handle: b.eu.handle })
  assert.equal((await abrir()).status, 403)
  await a.pedir('PUT', `/perfis/${b.eu.handle}/seguir`)
  assert.equal((await abrir()).status, 403)
  await b.pedir('PUT', `/perfis/${a.eu.handle}/seguir`)
  const { id } = (await abrir()).d
  assert.ok(id)
  await a.pedir('POST', `/conversas/${id}/mensagens`, { texto: 'oi' })
  assert.equal((await c.pedir('GET', `/conversas/${id}`)).status, 404)
  assert.equal((await c.pedir('POST', `/conversas/${id}/mensagens`, { texto: 'oi' })).status, 404)
  await b.pedir('PUT', `/perfis/${a.eu.handle}/bloquear`)
  assert.equal((await a.pedir('POST', `/conversas/${id}/mensagens`, { texto: 'oi?' })).status, 403)
  assert.equal((await a.pedir('GET', `/perfis/${b.eu.handle}`)).status, 404)
})

test('interesse: um lado só avisa, os dois dão match e abrem a conversa', async () => {
  const [a, b] = [await criar('pessoa', { nome: 'Lia Match' }), await criar('empresa', { nome: 'Casa Match' })]
  const video = postar(a)
  assert.equal((await new Pessoa().pedir('PUT', `/perfis/${a.eu.handle}/interesse`, {})).status, 401)
  assert.equal((await a.pedir('PUT', `/perfis/${a.eu.handle}/interesse`, {})).status, 400, 'não vale em si mesmo')

  const ida = (await b.pedir('PUT', `/perfis/${a.eu.handle}/interesse`, { postId: video })).d
  assert.deepEqual([ida.match, ida.conversaId], [false, null])
  await b.pedir('PUT', `/perfis/${a.eu.handle}/interesse`, { postId: video })
  assert.equal((await b.pedir('POST', '/conversas', { handle: a.eu.handle })).status, 403, 'um lado só não abre conversa')
  assert.equal((await a.pedir('GET', '/eu')).d.eu.interessados, 1)
  assert.deepEqual((await a.pedir('GET', '/avisos')).d.map((v: any) => v.tipo), ['interesse'], 'tocar duas vezes avisa uma')
  const caixa = (await a.pedir('GET', '/interesses')).d
  assert.equal(caixa.recebidos[0].quem.handle, b.eu.handle)
  assert.equal(caixa.recebidos[0].post.id, video)

  const volta = (await a.pedir('PUT', `/perfis/${b.eu.handle}/interesse`, {})).d
  assert.equal(volta.match, true)
  assert.ok(volta.conversaId)
  assert.equal((await b.pedir('GET', '/avisos')).d[0].tipo, 'match')
  assert.equal((await a.pedir('POST', `/conversas/${volta.conversaId}/mensagens`, { texto: 'oi' })).status, 201)
  assert.equal((await b.pedir('GET', `/perfis/${a.eu.handle}`)).d.match, true)
  assert.equal((await a.pedir('GET', '/interesses')).d.matches.length, 1)
  assert.equal((await a.pedir('GET', '/eu')).d.eu.interessados, 0)
})

test('interesse: vídeo de outra pessoa não entra, e bloquear desfaz o match', async () => {
  const [a, b, c] = [await criar('pessoa'), await criar('pessoa'), await criar('pessoa')]
  await a.pedir('PUT', `/perfis/${b.eu.handle}/interesse`, { postId: postar(c) })
  assert.equal((await b.pedir('GET', '/interesses')).d.recebidos[0].post, null)
  await b.pedir('PUT', `/perfis/${a.eu.handle}/interesse`, {})
  await b.pedir('PUT', `/perfis/${a.eu.handle}/bloquear`)
  assert.equal((await a.pedir('GET', '/interesses')).d.matches.length, 0)
  assert.equal((await a.pedir('PUT', `/perfis/${b.eu.handle}/interesse`, {})).status, 403)
  await b.pedir('DELETE', `/perfis/${a.eu.handle}/bloquear`)
  assert.equal((await a.pedir('GET', '/eu')).d.eu.interessados, 0)
})

test('freela só entra com valor, qualquer conta posta, e o feed filtra por categoria', async () => {
  const [a, outro] = [await criar('pessoa'), await criar('pessoa')]
  const novo = () => {
    const id = crypto.randomUUID()
    banco.rodar(`insert into envios (id, usuario_id, status, video, poster, duracao, criado_em) values (?,?,'pronto','/x.mp4','/x.jpg',10,?)`, id, a.eu.id, Date.now())
    return { envioId: id, tipo: 'freela', legenda: 'Loja virtual', area: 'Marketing' }
  }
  const sem = await a.pedir('POST', '/posts', novo())
  assert.equal(sem.status, 400)
  assert.match(sem.d.erro, /valor/)
  const com = await a.pedir('POST', '/posts', { ...novo(), valor: 900 })
  assert.equal(com.status, 201)
  assert.equal(com.d.valor, 900)
  assert.equal((await a.pedir('POST', '/posts', { ...novo(), tipo: 'dica', valor: 900 })).d.valor, null, 'valor só vale para freela')
  const { posts } = (await outro.pedir('GET', '/feed?tipo=freela')).d
  assert.ok(posts.length && posts.every((p: any) => p.tipo === 'freela'))
})

test('site e app saem do mesmo servidor, sem vazar o resto da pasta', async () => {
  const raiz = join(pasta, 'site')
  for (const p of ['assets', 'app/dist/assets', 'app/dados']) mkdirSync(join(raiz, p), { recursive: true })
  const por = (c: string, t: string) => writeFileSync(join(raiz, c), t)
  por('index.html', '<!DOCTYPE html><html lang="pt-BR"><p>site</p></html>'); por('styles.css', 'a{}'); por('README.md', 'x'); por('app/dados/trampee.db', 'segredo')
  por('assets/v.mp4', '0123456789'); por('app/dist/index.html', '<p>app</p>'); por('app/dist/assets/a.js', '1')
  const s = criarApp({ banco, midia, demo: false, site: join(raiz, 'app/dist'), pagina: raiz }).app
  const ir = (u: string, headers = {}) => s.request(`http://trampee.test${u}`, { headers })
  const casa = await ir('/')
  assert.match(await casa.text(), /data-app="\/app"/)
  assert.match(casa.headers.get('content-security-policy')!, /connect-src 'self';/)
  const tela = await ir('/app/u/joao.avila')
  assert.equal(await tela.text(), '<p>app</p>')
  assert.equal((await ir('/app')).status, 200)
  assert.equal((await ir('/app/assets/a.js')).status, 200)
  assert.equal((await ir('/app/assets/falta.js')).status, 404)
  const pedaco = await ir('/assets/v.mp4', { range: 'bytes=2-4' })
  assert.deepEqual([pedaco.status, await pedaco.text()], [206, '234'])
  assert.equal((await ir('/assets/v.mp4', { range: 'bytes=99-' })).status, 416)
  for (const u of ['/README.md', '/app/dados/trampee.db', '/assets/../README.md', '/assets/..%2fapp%2fdados%2ftrampee.db', '/assets/%2e%2e%5cREADME.md', '/.git/config'])
    assert.equal((await ir(u)).status, 404, u)
})

test('feed: visitante vê, dono não vê o próprio, bloqueado e denunciado somem, vaga encerrada sai', async () => {
  const [a, b, e] = [await criar('pessoa'), await criar('pessoa'), await criar('empresa')]
  const [doA, doB] = [postar(a), postar(b)]
  const v = await abrirVaga(e)
  const daVaga = postar(e, { tipo: 'vaga', vaga: v.id })
  const ids = async (p: Pessoa) => {
    const vistos: number[] = []
    for (;;) {
      const r = (await p.pedir('GET', `/feed?excluir=${vistos.join(',')}`)).d
      if (r.deuAVolta || !r.posts.length) return vistos
      vistos.push(...r.posts.map((x: any) => x.id))
    }
  }
  const visitante = await ids(new Pessoa())
  assert.ok([doA, doB, daVaga].every((i) => visitante.includes(i)))
  assert.equal(new Set(visitante).size, visitante.length)
  assert.ok(!(await ids(a)).includes(doA))
  await a.pedir('POST', `/posts/${doB}/denunciar`, { motivo: 'Outro motivo' })
  await e.pedir('PATCH', `/vagas/${v.id}`, { aberta: false })
  const depois = await ids(a)
  assert.ok(!depois.includes(doB) && !depois.includes(daVaga))
  assert.equal((await new Pessoa().pedir('GET', '/feed?aba=seguindo')).status, 401)
})

test('veja também: primeiro da mesma pessoa, sem repetir o próprio, sem bloqueado nem vaga encerrada', async () => {
  const [a, b, e] = [await criar('pessoa'), await criar('pessoa'), await criar('empresa')]
  const [um, dois, deB] = [postar(a), postar(a), postar(b)]
  const v = await abrirVaga(e)
  const daVaga = postar(e, { tipo: 'vaga', vaga: v.id })
  const ids = async (p: Pessoa) => (await p.pedir('GET', `/posts/${um}/parecidos`)).d.map((x: any) => x.id)
  const antes = await ids(e)
  assert.equal(antes[0], dois)
  assert.ok(!antes.includes(um) && antes.length <= 6)
  await e.pedir('PATCH', `/vagas/${v.id}`, { aberta: false })
  await e.pedir('PUT', `/perfis/${b.eu.handle}/bloquear`)
  const depois = await ids(e)
  assert.ok(!depois.includes(daVaga) && !depois.includes(deB))
})

test('perfis de exemplo antigos são trocados uma vez só, com cópia, e conta de verdade fica', async () => {
  const b = new Banco(join(pasta, 'exemplos.db'))
  const copia = join(pasta, 'copia.db')
  const novo = (id: number, handle: string, demo: number) => b.rodar(`insert into usuarios (id, tipo, handle, nome, email, senha, demo, criado_em) values (?,'pessoa',?,?,?,'-',?,0)`, id, handle, handle, `${handle}@teste.invalid`, demo)
  novo(1, 'boneco.antigo', 1)
  novo(2, 'gente.de.verdade', 0)
  assert.equal(await prepararDemo(b, copia), true)
  const tem = (banco: Banco, h: string) => !!banco.um('select 1 from usuarios where handle = ?', h)
  assert.deepEqual([tem(b, 'boneco.antigo'), tem(b, 'gente.de.verdade'), tem(b, 'davi.barista')], [false, true, true])
  assert.equal(await prepararDemo(b, copia), false)
  b.fechar()
  const c = new Banco(copia)
  assert.ok(tem(c, 'boneco.antigo'))
  c.fechar()
})

test('banco antigo ganha a coluna de vídeo mudo sem perder nada', () => {
  const arquivo = join(pasta, 'antigo.db')
  const velho = new Banco(arquivo)
  velho.rodar(`insert into usuarios (id, tipo, handle, nome, email, senha, criado_em) values (1,'pessoa','x','X','x@teste.invalid','-',0)`)
  velho.rodar(`insert into envios (id, usuario_id, criado_em) values ('a',1,0)`)
  velho.rodar('alter table envios drop column mudo')
  velho.fechar()
  const novo = new Banco(arquivo)
  assert.equal(novo.um(`select mudo from envios where id = 'a'`)!.mudo, 0)
  novo.fechar()
})

test('curtir, salvar e comentar; só o autor ou o dono do vídeo apaga comentário', async () => {
  const [dono, a, b] = [await criar('pessoa'), await criar('pessoa'), await criar('pessoa')]
  const p = postar(dono)
  assert.equal((await new Pessoa().pedir('PUT', `/posts/${p}/curtir`)).status, 401)
  await a.pedir('PUT', `/posts/${p}/curtir`)
  await a.pedir('PUT', `/posts/${p}/curtir`)
  await a.pedir('PUT', `/posts/${p}/salvar`)
  const k = (await a.pedir('POST', `/posts/${p}/comentarios`, { texto: '  <b>boa</b> ' })).d
  assert.equal(k.texto, '<b>boa</b>')
  const post = (await a.pedir('GET', `/posts/${p}`)).d
  assert.deepEqual([post.curtidas, post.salvos, post.comentarios, post.euCurti], [1, 1, 1, true])
  assert.equal((await a.pedir('GET', '/salvos')).d.length, 1)
  assert.equal((await b.pedir('DELETE', `/comentarios/${k.id}`)).status, 404)
  assert.equal((await dono.pedir('DELETE', `/comentarios/${k.id}`)).status, 200)
  assert.equal((await b.pedir('DELETE', `/posts/${p}`)).status, 404)
  assert.equal((await dono.pedir('DELETE', `/posts/${p}`)).status, 200)
})

test('ninguém confirma a própria habilidade', async () => {
  const [a, b] = [await criar('pessoa', { habilidades: ['Navalha'] }), await criar('pessoa')]
  assert.equal((await a.pedir('PUT', `/perfis/${a.eu.handle}/habilidades/Navalha`)).status, 400)
  assert.equal((await b.pedir('PUT', `/perfis/${a.eu.handle}/habilidades/navalha`)).status, 200)
  assert.equal((await b.pedir('GET', `/perfis/${a.eu.handle}`)).d.habilidades[0].confirmacoes, 1)
})

test('vídeo: arquivo falso é recusado, vídeo real converte, publica e toca em pedaços', async () => {
  const p = await criar('pessoa')
  assert.equal((await p.pedir('POST', '/envios', Buffer.from('#EXTM3U\nfile:///c:/segredo.txt\n'))).status, 400)
  const bruto = join(pasta, 'bruto.webm')
  const f = spawnSync('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', 'testsrc=s=640x360:d=1.5', '-f', 'lavfi', '-i', 'sine=d=1.5', '-shortest', bruto], { encoding: 'utf8' })
  assert.equal(f.status, 0, f.stderr)
  const { id } = (await p.pedir('POST', '/envios', readFileSync(bruto))).d
  const corpo = { envioId: id, tipo: 'oficio', legenda: 'teste', area: 'Indústria' }
  assert.equal((await (await criar('pessoa')).pedir('POST', '/posts', corpo)).status, 404, 'envio de outra pessoa')
  const post = await p.pedir('POST', '/posts', corpo)
  assert.equal(post.status, 201, JSON.stringify(post.d))
  assert.equal((await p.pedir('POST', '/posts', corpo)).status, 409)
  let e: any
  for (let i = 0; i < 100 && (e = (await p.pedir('GET', `/envios/${id}`)).d).status === 'processando'; i++) await new Promise((r) => setTimeout(r, 100))
  assert.equal(e.status, 'pronto')
  const pedaco = await app.request(`http://trampee.test${e.video}`, { headers: { range: 'bytes=0-99' } })
  assert.equal(pedaco.status, 206)
  assert.equal((await pedaco.arrayBuffer()).byteLength, 100)
  assert.match(pedaco.headers.get('content-range')!, /^bytes 0-99\/\d+$/)
  assert.equal((await app.request(`http://trampee.test${e.video}`, { headers: { range: 'bytes=99999999-' } })).status, 416)
})

test('mídia não entrega arquivo fora da pasta', async () => {
  writeFileSync(join(pasta, 'segredo.jpg'), 'segredo')
  for (const u of ['/midia/u/../segredo.jpg', '/midia/u/%2e%2e%2fsegredo.jpg', '/midia/u/..%5csegredo.jpg', '/midia/demo/../segredo.jpg'])
    assert.equal((await app.request(`http://trampee.test${u}`)).status, 404, u)
})

test('apagar a conta pede a senha e leva tudo junto', async () => {
  const p = await criar('pessoa')
  const post = postar(p)
  assert.equal((await p.pedir('DELETE', '/eu', { senha: 'errada' })).status, 403)
  assert.equal((await p.pedir('DELETE', '/eu', { senha: 'senha-de-teste' })).status, 200)
  assert.equal(banco.um('select 1 from posts where id = ?', post), undefined)
  assert.equal((await new Pessoa().pedir('GET', `/perfis/${p.eu.handle}`)).status, 404)
})
