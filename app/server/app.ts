import { Hono } from 'hono'
import { getCookie } from 'hono/cookie'
import { HTTPException } from 'hono/http-exception'
import { createReadStream } from 'node:fs'
import { readFile, stat } from 'node:fs/promises'
import { Readable } from 'node:stream'
import { extname, resolve, sep } from 'node:path'
import type { Banco } from './banco.ts'
import { Consultas } from './consultas.ts'
import { AoVivo } from './ao-vivo.ts'
import type { Midia } from './midia.ts'
import type { Ctx, Env } from './contexto.ts'
import { digerir } from './seguranca.ts'
import { COOKIE, rotasConta } from './rotas/conta.ts'
import { rotasFeed } from './rotas/feed.ts'
import { rotasVagas } from './rotas/vagas.ts'
import { rotasRecados } from './rotas/recados.ts'


const ESTATICOS: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.json': 'application/json',
  '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp4': 'video/mp4',
}

/** Arquivo do site, com pedaços: sem isso o Safari não toca vídeo. */
function entregar(caminho: string, total: number, faixa?: string) {
  const cab: Record<string, string> = { 'content-type': ESTATICOS[extname(caminho)] ?? 'application/octet-stream', 'accept-ranges': 'bytes', 'cache-control': 'no-cache' }
  const m = /^bytes=(\d*)-(\d*)$/.exec(faixa ?? '')
  let [ini, fim] = [0, total - 1]
  if (m && (m[1] || m[2])) {
    ini = m[1] ? Number(m[1]) : Math.max(0, total - Number(m[2]))
    fim = m[1] && m[2] ? Math.min(Number(m[2]), total - 1) : total - 1
    if (ini > fim) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${total}` } })
    cab['content-range'] = `bytes ${ini}-${fim}/${total}`
  }
  cab['content-length'] = String(fim - ini + 1)
  return new Response(Readable.toWeb(createReadStream(caminho, { start: ini, end: fim })) as ReadableStream, { status: m ? 206 : 200, headers: cab })
}

export function criarApp(o: { banco: Banco; midia: Midia; demo: boolean; site?: string; pagina?: string; cadastrosPorHora?: number }) {
  const x: Ctx = { banco: o.banco, midia: o.midia, demo: o.demo, cadastrosPorHora: o.cadastrosPorHora ?? 20, consultas: new Consultas(o.banco), aoVivo: new AoVivo() }
  const app = new Hono<Env>()

  app.onError((e, c) => {
    if (e instanceof HTTPException) return c.json({ erro: e.message }, e.status)
    console.error(`[erro] ${c.req.method} ${c.req.path}`, e)
    return c.json({ erro: 'Algo quebrou do nosso lado. Tente de novo.' }, 500)
  })

  app.use('*', async (c, seguir) => {
    await seguir()
    c.header('x-content-type-options', 'nosniff')
    c.header('referrer-policy', 'strict-origin-when-cross-origin')
    c.header('x-frame-options', 'SAMEORIGIN')
    c.header('permissions-policy', 'camera=(self), microphone=(self), geolocation=()')
    if (c.res.headers.get('content-type')?.startsWith('text/html'))
      c.header('content-security-policy', `default-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; connect-src 'self'; frame-ancestors 'self'; base-uri 'none'; form-action 'self'`)
  })

  app.use('/api/*', async (c, seguir) => {
    // Pedido que altera algo só vale se partiu do próprio site.
    if (c.req.method !== 'GET' && c.req.method !== 'HEAD') {
      const origem = c.req.header('origin')
      if (origem && URL.parse(origem)?.host !== c.req.header('host')) return c.json({ erro: 'Pedido recusado.' }, 403)
    }
    c.header('cache-control', 'no-store')
    const token = getCookie(c, COOKIE)
    c.set('usuario', token
      ? o.banco.um('select u.* from sessoes s join usuarios u on u.id = s.usuario_id where s.token = ? and s.expira_em > ?', digerir(token), Date.now()) ?? null
      : null)
    await seguir()
  })
  app.route('/api', rotasConta(x))
  app.route('/api', rotasFeed(x))
  app.route('/api', rotasVagas(x))
  app.route('/api', rotasRecados(x))
  app.all('/api/*', (c) => c.json({ erro: 'Não encontramos o que você procurava.' }, 404))

  app.get('/midia/*', (c) => o.midia.servir(c.req.path, c.req.header('range'), c.req.method === 'HEAD'))

  if (o.site) {
    const raiz = resolve(o.site)
    app.get('/app/*', async (c) => {
      const rota = decodeURIComponent(c.req.path).slice('/app'.length)
      const pedido = resolve(raiz, `.${rota}`)
      const dentro = pedido.startsWith(raiz + sep) && (await stat(pedido).catch(() => null))?.isFile()
      // Endereço de tela (/app/vagas, /app/u/fulano) recebe o app; arquivo que falta recebe 404.
      if (!dentro && extname(rota) && !rota.startsWith('/u/')) return c.text('Não encontrado', 404)
      const caminho = dentro ? pedido : resolve(raiz, 'index.html')
      const corpo = await readFile(caminho).catch(() => null)
      if (!corpo) return c.text('O app ainda não foi montado. Rode: npm run build', 503)
      return c.body(corpo, 200, {
        'content-type': ESTATICOS[extname(caminho)] ?? 'application/octet-stream',
        'cache-control': rota.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
      })
    })
  }

  // O site de apresentação. A pasta dele também guarda este projeto, então só sai o que está nesta lista.
  if (o.pagina) {
    const raiz = resolve(o.pagina)
    const recursos = resolve(raiz, 'assets')
    app.get('/', async (c) => {
      const html = await readFile(resolve(raiz, 'index.html'), 'utf8').catch(() => null)
      return html ? c.html(html.replace('<html ', '<html data-app="/app" '), 200, { 'cache-control': 'no-cache' }) : c.redirect('/app')
    })
    app.get('*', async (c) => {
      const pedido = resolve(raiz, `.${decodeURIComponent(c.req.path)}`)
      const liberado = pedido.startsWith(recursos + sep) || pedido === resolve(raiz, 'styles.css') || pedido === resolve(raiz, 'script.js')
      const info = liberado ? await stat(pedido).catch(() => null) : null
      if (!info?.isFile()) return c.text('Não encontrado', 404)
      return entregar(pedido, info.size, c.req.header('range'))
    })
  }
  return { app, x }
}
