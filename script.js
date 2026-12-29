import { Cama, calmo } from './assets/cama.js'
const q = (s, d = document) => d.querySelector(s)
const qa = (s, d = document) => [...d.querySelectorAll(s)]

// O aplicativo mora no mesmo endereço quando o servidor do Trampee está ligado. Fora dele, os botões somem.
const app = document.documentElement.dataset.app
if (app) for (const a of qa('[data-rota]')) a.href = app + (a.dataset.rota === '/' ? '/' : a.dataset.rota)
else document.documentElement.classList.add('sem-app')

// Vídeo só roda quando está na tela.
const olho = new IntersectionObserver((l) => l.forEach(({ target: v, isIntersecting }) => (isIntersecting && !calmo() ? v.play().catch(() => {}) : v.pause())), { threshold: 0.15 })
qa('video').forEach((v) => olho.observe(v))

const vista = new Set()
const olhoCama = new IntersectionObserver((l) => l.forEach((e) => { const c = camas.get(e.target); e.isIntersecting ? vista.add(c) : vista.delete(c) }))
const camas = new Map()
const criar = (svg, opcoes) => { const c = new Cama(svg, opcoes); camas.set(svg, c); olhoCama.observe(svg); return c }

// Cada faixa começa num pano que balança com a rolagem.
for (const f of qa('.faixa')) {
  const c = criar(q(':scope > .pano', f), { soltura: 90, firmeza: 1500, freio: 3 })
  const pesar = () => c.puxar(c.w / 2, Math.min(64, c.w * 0.05), c.w * 0.26, 'peso')
  pesar(); addEventListener('resize', pesar)
  c.divisa = true
}
let antes = scrollY
const topo = q('.topo')
addEventListener('scroll', () => {
  const d = Math.max(-90, Math.min(90, scrollY - antes))
  antes = scrollY
  topo.classList.toggle('solto', scrollY > 40)
  if (Math.abs(d) > 3) topo.classList.toggle('fora', d > 0 && scrollY > 160)
  for (const c of vista) if (c.divisa) c.bater(c.w * (0.35 + Math.random() * 0.3), -d * 5, c.w * 0.2)
}, { passive: true })

/** Pega, arrasta e joga com o mouse; no toque, um toque faz pular. */
function brincar(c, corpo) {
  const { el } = corpo
  let pega = null
  el.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button) return
    e.preventDefault()
    el.setPointerCapture(e.pointerId)
    pega = { x: e.clientX, y: e.clientY, t: performance.now(), andou: 0 }
    corpo.preso = true; corpo.vx = corpo.vy = 0
  })
  el.addEventListener('pointermove', (e) => {
    if (!pega) return
    const [dx, dy, agora] = [e.clientX - pega.x, e.clientY - pega.y, performance.now()]
    const dt = Math.max(8, agora - pega.t) / 1000
    corpo.x += dx; corpo.y += dy
    corpo.vx = corpo.vx * 0.6 + (dx / dt) * 0.4; corpo.vy = corpo.vy * 0.6 + (dy / dt) * 0.4
    pega = { x: e.clientX, y: e.clientY, t: agora, andou: pega.andou + Math.abs(dx) + Math.abs(dy) }
    c.mexer()
  })
  const largar = () => {
    if (!pega) return
    const parado = performance.now() - pega.t > 90
    if (pega.andou < 6) pular()
    else if (parado) corpo.vx = corpo.vy = 0
    corpo.vx = Math.max(-1400, Math.min(1400, corpo.vx)); corpo.vy = Math.max(-1700, Math.min(1700, corpo.vy))
    corpo.preso = false; pega = null; c.mexer()
  }
  const pular = () => { corpo.vy = -1350; corpo.vx += (Math.random() - 0.5) * 160; c.mexer() }
  el.addEventListener('pointerup', largar); el.addEventListener('pointercancel', largar)
  el.addEventListener('click', (e) => { if (e.detail === 0 || e.pointerType !== 'mouse') pular() })
}
/** Leva cada corpo de volta para o lugar dele, sem pressa. */
const arrumar = (c) => setInterval(() => { if (vista.has(c)) for (const b of c.corpos) if (!b.preso && b.casa != null) { const f = (b.casa() - b.x) * 0.09; if (Math.abs(f) > 0.5) { b.vx += f; b.vx *= 0.96 } } }, 50)

// ---------- abertura: os vídeos caem na cama ----------
{
  const caixa = q('#cama')
  const c = criar(q('.pano', caixa), { firmeza: 1300, soltura: 210, linha: 0 })
  const cartoes = qa('.cartao', caixa).filter((e) => getComputedStyle(e).display !== 'none')
  const n = cartoes.length
  const medir = () => {
    const alto = caixa.clientHeight
    const largura = Math.min(innerWidth < 821 ? innerWidth * 0.3 : innerWidth * 0.135, (alto - 60) / 1.62 / (innerWidth < 821 ? 1.1 : 1), 230)
    caixa.style.setProperty('--lc', `${largura}px`)
    c.mudarLinha(Math.min(alto - Math.max(74, largura * 0.44), largura * 1.62 + 90))
    return largura
  }
  let l = medir()
  cartoes.forEach((el, i) => {
    const casa = () => c.w / 2 + (i - (n - 1) / 2) * Math.min(l * 1.32, (c.w - l - 24) / Math.max(1, n - 1))
    const b = c.por({ el, x: casa(), y: calmo() ? c.linha - l * 0.8 : -500 - ((i * 7) % n) * 260, r: l / 2, ry: (l * 14.6) / 18, massa: l * 3.1, cartao: true, solido: true, paredes: true })
    b.casa = casa
    brincar(c, b)
  })
  arrumar(c)
  addEventListener('resize', () => { l = medir(); for (const b of c.corpos) { b.r = l / 2; b.ry = (l * 14.6) / 18; b.massa = l * 3.1; b.x = b.casa() } c.mexer() })
  let ultimo = 0
  caixa.addEventListener('pointermove', (e) => { const r = caixa.getBoundingClientRect(); const y = e.clientY - r.top; if (y > c.linha - 12 && performance.now() - ultimo > 40) { ultimo = performance.now(); c.bater(e.clientX - r.left, 190, 50) } })
}

// ---------- o roteiro anda junto com o vídeo ----------
{
  const itens = qa('#roteiro li')
  const seg = itens.map((l) => Number(l.dataset.seg))
  const barras = qa('.trechos i')
  barras.forEach((b, i) => (b.style.flexGrow = seg[i]))
  const deixa = q('#deixa')
  const TOTAL = 12000 // 25 segundos de roteiro contados em 12
  let atual = -1
  let t = 0
  let na = false
  new IntersectionObserver(([e]) => (na = e.isIntersecting)).observe(q('.gravando'))
  setInterval(() => {
    if (!na) return
    t = calmo() ? 0 : (t + 100) % TOTAL
    let s = (t / TOTAL) * 25
    let i = 0
    barras.forEach((b, k) => b.style.setProperty('--foi', Math.max(0, Math.min(1, (s - seg.slice(0, k).reduce((a, x) => a + x, 0)) / seg[k]))))
    while (i < seg.length - 1 && s >= seg[i]) s -= seg[i++]
    if (i === atual) return
    atual = i
    itens.forEach((l, k) => l.classList.toggle('agora', k === i))
    deixa.textContent = itens[i].lastChild.textContent
    deixa.classList.remove('troca'); void deixa.offsetWidth; deixa.classList.add('troca')
  }, 100)
}

// ---------- segurar de verdade ----------
{
  const caixa = q('#dupla')
  const c = criar(q('.pano', caixa), { firmeza: 1100, soltura: 230 })
  const [a, b] = qa('.bola', caixa)
  const medir = () => { const l = Math.min(190, innerWidth * 0.33); caixa.style.setProperty('--lb', `${l}px`); c.mudarLinha(caixa.clientHeight - Math.max(110, l * 0.75)); return l }
  let l = medir()
  let juntos = false
  const corpos = [a, b].map((el, i) => {
    const s = i ? 1 : -1
    const x = c.por({ el, x: c.w / 2 + s * c.w * 0.27, y: c.linha - l, r: l / 2, massa: l * 2.6, solido: true, paredes: true, reto: true })
    x.casa = () => c.w / 2 + s * (juntos ? l * 0.5 : Math.min(c.w * 0.27, 330))
    brincar(c, x)
    return x
  })
  arrumar(c)
  addEventListener('resize', () => { l = medir(); for (const x of corpos) { x.r = x.ry = l / 2; x.x = x.casa() } c.mexer() })
  const botao = q('#segura')
  const [titulo, texto] = [q('#match-titulo'), q('#match-texto')]
  const guardado = [titulo.textContent, texto.textContent]
  let relogio = 0
  let volta = 0
  const soltar = () => { clearTimeout(relogio); botao.classList.remove('segurando'); c.soltar('dedo') }
  const disparar = () => {
    soltar(); juntos = true
    corpos.forEach((x, i) => { x.vy = -1250; x.vx = (i ? -1 : 1) * Math.min(520, c.w * 0.6) })
    c.mexer()
    navigator.vibrate?.([16, 40, 34])
    titulo.textContent = 'Deu match!'; texto.textContent = 'Davi e Cida querem conversar. No app, a mensagem já pode ir.'
    clearTimeout(volta); volta = setTimeout(() => { juntos = false; [titulo.textContent, texto.textContent] = guardado }, 6500)
  }
  botao.addEventListener('pointerdown', (e) => { if (e.button) return; botao.classList.add('segurando'); c.puxar(c.w / 2, 90, c.w * 0.12); relogio = setTimeout(disparar, 700) })
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) botao.addEventListener(ev, soltar)
  botao.addEventListener('contextmenu', (e) => e.preventDefault())
  botao.addEventListener('click', (e) => { if (e.detail === 0) disparar() })
}

// ---------- cabe todo trampo ----------
{
  const botoes = qa('#trampos button')
  const video = q('#video-trampo')
  let i = 0
  let mexeu = 0
  const ir = (k) => {
    i = k
    botoes.forEach((b, j) => b.setAttribute('aria-pressed', j === k))
    const v = botoes[k].dataset.v
    if (video.src.includes(v)) return
    video.poster = `assets/videos/${v}.webp`; video.src = `assets/videos/${v}.mp4`
    if (!calmo()) video.play().catch(() => {})
  }
  botoes.forEach((b, k) => { const f = () => { mexeu = performance.now(); ir(k) }; b.addEventListener('click', f); b.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && f()); b.addEventListener('focus', f) })
  ir(0)
  let na = false
  new IntersectionObserver(([e]) => (na = e.isIntersecting), { threshold: 0.3 }).observe(video)
  setInterval(() => { if (na && !calmo() && performance.now() - mexeu > 6000) ir((i + 1) % botoes.length) }, 2600)
}

// ---------- fim: a turma toda na cama ----------
{
  const caixa = q('#turma')
  const c = criar(q('.pano', caixa), { firmeza: 1500, soltura: 260 })
  const gente = ['taina.solda', 'jonas.eletrica', 'ana.souza', 'marli.costura', 'davi.barista', 'cida.moraes', 'well.naregua', 'rodrigo.mkt', 'felipe.codes', 'rafa.kimura', 'mel.ribeiro']
  const n = innerWidth < 821 ? 6 : gente.length
  const lado = () => (innerWidth < 821 ? innerWidth * 0.235 : Math.min(170, innerWidth * 0.098))
  const medir = () => { caixa.style.setProperty('--lb', `${lado()}px`); c.mudarLinha(caixa.clientHeight - 130) }
  medir(); addEventListener('resize', () => { medir(); for (const b of c.corpos) b.r = b.ry = lado() / 2 })
  new IntersectionObserver((l, o) => {
    if (!l[0].isIntersecting) return
    o.disconnect()
    gente.slice(0, n).forEach((g, i) => setTimeout(() => {
      const el = Object.assign(new Image(), { src: `assets/fotos/${g}.webp`, alt: '', className: 'bola', draggable: false })
      caixa.append(el)
      const r = lado() / 2
      brincar(c, c.por({ el, x: c.w * (0.1 + 0.8 * ((i * 0.382) % 1)), y: calmo() ? c.linha - r : -r * 2, vy: 300, vx: (Math.random() - 0.5) * 200, r, massa: r * 6, solido: true, paredes: true, reto: true }))
    }, calmo() ? 0 : i * 130))
  }, { threshold: 0.25 }).observe(caixa)
}
