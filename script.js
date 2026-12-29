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
  const pular = () => { corpo.vy = corpo.cartao && innerWidth < 821 ? -760 : -1200; corpo.vx += (Math.random() - 0.5) * 160; c.mexer() }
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
  // Quem pula manda na frase e na cor da página.
  const inicio = q('.inicio')
  const oque = q('#oque')
  let vez = cartoes.findIndex((e) => e.dataset.oque === 'café')
  let mudou = performance.now()
  const entrar = (i, pulando) => {
    mudou = performance.now()
    vez = i
    const d = cartoes[i].dataset
    inicio.style.setProperty('--fundo', d.fundo); inicio.style.setProperty('--cor', d.pano)
    cartoes.forEach((e, k) => e.classList.toggle('na-vez', k === i))
    if (oque.textContent === d.oque) return
    const antes = oque.offsetWidth
    oque.replaceChildren(...[...d.oque].map((letra, k) => Object.assign(document.createElement('i'), { textContent: letra, style: `--i:${k}` })))
    if (!calmo()) oque.animate([{ width: `${antes}px`, transform: 'scale(1.05, .8)' }, { width: `${oque.offsetWidth}px`, transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.34, 1.7, .56, 1)' })
    if (pulando && !calmo()) {
      // Pula até logo abaixo do texto: ninguém lê com um cartão passando atrás.
      const b = c.corpos[i]
      const livre = b.y - b.ry - (q('.inicio-texto p').getBoundingClientRect().bottom - caixa.getBoundingClientRect().top)
      b.vy = -Math.sqrt(4800 * Math.min(260, Math.max(24, livre))); c.mexer()
    }
  }
  entrar(vez, false)
  cartoes.forEach((el, i) => el.addEventListener('click', () => entrar(i, false)))
  setInterval(() => { if (vista.has(c) && !document.hidden && !calmo() && performance.now() - mudou > 3400 && !c.corpos.some((b) => b.preso)) entrar((vez + 1) % n, true) }, 300)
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

// ---------- o feed no celular: a faixa pega a cor do vídeo ----------
{
  const rolo = q('.cel-rolo')
  const faixa = q('#feed')
  const fala = q('#fala')
  const artigos = qa('article', rolo)
  const FALAS = [['Marli', '“Sai da terra de manhã e chega na sua porta à tarde.”'], ['Duda', '“As pedrinhas vão por último, uma por uma, com pinça.”'], ['Forno Bento', 'Condução paga na madrugada e resposta em até 4 dias.'],
    ['Wellington', '“Ele saiu pedindo foto.”'], ['Lorena', '“Meço a luz, respiro e só então aperto.”']]
  let atual = 0
  let mexeu = 0
  const mostrar = (i) => {
    atual = i
    faixa.style.setProperty('--cor', artigos[i].dataset.cor)
    q('b', fala).textContent = FALAS[i][0]; q('span', fala).textContent = FALAS[i][1]
    fala.classList.remove('troca'); void fala.offsetWidth; fala.classList.add('troca')
    camas.get(q(':scope > .pano', faixa))?.bater(innerWidth * 0.3, 700, innerWidth * 0.12)
  }
  rolo.addEventListener('scroll', () => { const i = Math.round(rolo.scrollTop / rolo.clientHeight); if (i !== atual && artigos[i]) mostrar(i) }, { passive: true })
  const ir = (i) => rolo.scrollTo({ top: i * rolo.clientHeight, behavior: calmo() ? 'instant' : 'smooth' })
  const mexi = () => (mexeu = performance.now())
  for (const ev of ['wheel', 'touchstart', 'keydown', 'pointerdown']) rolo.addEventListener(ev, mexi, { passive: true })
  q('.cel-proximo').addEventListener('click', () => { mexi(); ir((atual + 1) % artigos.length) })
  let na = false
  new IntersectionObserver(([e]) => (na = e.isIntersecting), { threshold: 0.5 }).observe(q('#celular'))
  setInterval(() => { if (na && !calmo() && !document.hidden && performance.now() - mexeu > 9000) ir((atual + 1) % artigos.length) }, 4200)
}

// ---------- a régua de salário: a bolinha pesa no pano e as vagas entram e saem ----------
{
  const VAGAS = [ // [vídeo, mínimo, máximo, vaga, onde, prazo, cor]
    ['viga-vaga', 3400, 4600, 'Marceneiro(a) de obra', 'Joinville, SC', 5, '#FF7060'],
    ['aroeira-vaga', 2200, 3900, 'Vendedor(a) de loja', 'São Paulo, SP', 3, '#C5DF3C'],
    ['fornobento-vaga', 2900, 3700, 'Padeiro(a)', 'Belo Horizonte, MG', 4, '#FF9340'],
    ['rotanorte-vaga', 2600, 3200, 'Operador(a) de empilhadeira', 'Goiânia, GO', 7, '#4FD184'],
    ['pilha-vaga', 2700, 3100, 'Atendimento a clientes', 'Remoto', 5, '#6BB0FF'],
    ['davi-cafe', 2300, 2800, 'Barista e atendimento', 'Belo Horizonte, MG', 4, '#FFCB1F'],
    ['casco-vaga', 2100, 2600, 'Manutenção de barcos', 'Itajaí, SC', 5, '#3FD2CB'],
    ['lucas-corre', 2100, 2500, 'Entregador(a) de bike', 'Belo Horizonte, MG', 4, '#FF8DBB'],
    ['growtech-vaga', 2000, 2400, 'Estágio em desenvolvimento', 'São Paulo, SP', 4, '#6BB0FF'],
  ]
  const NUMEROS = ['Nenhuma', 'Uma', 'Duas', 'Três', 'Quatro', 'Cinco', 'Seis', 'Sete', 'Oito', 'Nove']
  const reais = (n) => n.toLocaleString('pt-BR')
  const lista = q('#lista-vagas')
  const cartoes = VAGAS.map(([v, min, max, nome, onde, prazo, cor]) => {
    const a = document.createElement(app ? 'a' : 'div')
    if (app) a.href = `${app}/vagas`
    a.className = 'vaga'; a.style.setProperty('--cor', cor)
    a.innerHTML = `<video src="assets/videos/${v}.mp4" poster="assets/videos/${v}.webp" muted loop playsinline preload="none"></video><strong><small>R$</small> ${reais(min)} a ${reais(max)}</strong><b>${nome}</b><span>${onde}</span><em>Responde em ${prazo} dias</em>`
    const video = q('video', a)
    a.addEventListener('pointerenter', () => { if (!calmo()) video.play().catch(() => {}) })
    a.addEventListener('pointerleave', () => video.pause())
    lista.append(a)
    return a
  })
  const campo = q('#salario')
  const caixa = q('#regua')
  const bola = q('.bolinha', caixa)
  const c = criar(q('.pano', caixa), { soltura: 170, firmeza: 1100 })
  const R = 27
  let x = 0
  const alvo = () => { const m = Math.max(R + 14, (c.w - 1100) / 2); return m + ((campo.value - campo.min) / (campo.max - campo.min)) * (c.w - 2 * m) }
  const guiado = () => (x += (alvo() - x) * 0.05)
  const medir = () => { c.mudarLinha(caixa.clientHeight - 118); const m = Math.max(R + 14, (c.w - 1100) / 2) - R; campo.style.left = `${m}px`; campo.style.width = `${c.w - 2 * m}px`; campo.style.top = `${c.linha - 64}px` }
  medir(); x = alvo()
  const corpo = c.por({ el: bola, x, y: c.linha - 160, r: R, massa: R * 34, reto: true, guiado })
  addEventListener('resize', () => { medir(); x = alvo(); c.mexer() })
  let mostrando = ''
  const filtrar = () => {
    const quer = Number(campo.value)
    q('#quanto').textContent = `R$ ${reais(quer)}`
    campo.setAttribute('aria-valuetext', `R$ ${reais(quer)} por mês`)
    c.mexer()
    const cabe = VAGAS.map((v) => v[2] >= quer)
    if (cabe.join() === mostrando) return
    mostrando = cabe.join()
    const antes = new Map(cartoes.filter((e) => !e.hidden).map((e) => [e, e.getBoundingClientRect()]))
    cartoes.forEach((e, i) => (e.hidden = !cabe[i]))
    const total = cabe.filter(Boolean).length
    q('#quantas').textContent = `${NUMEROS[total]} ${total === 1 ? 'vaga paga' : 'vagas pagam'} isso ou mais`
    if (calmo()) return
    for (const e of cartoes) if (!e.hidden) {
      const [a, d] = [antes.get(e), e.getBoundingClientRect()]
      e.animate(a ? [{ transform: `translate(${a.left - d.left}px, ${a.top - d.top}px)` }, { transform: 'none' }] : [{ transform: 'translateY(60px) scale(.8)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 480, easing: 'cubic-bezier(.34, 1.5, .56, 1)' })
    }
  }
  campo.addEventListener('input', filtrar)
  campo.addEventListener('change', () => { corpo.vy = -620; c.mexer() })
  filtrar()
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
    titulo.textContent = 'Deu match!'; texto.textContent = 'Davi e Camila querem conversar. No app, a mensagem já pode ir.'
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
    q('.trampos').style.setProperty('--cor', botoes[k].dataset.cor)
    if (!calmo()) video.parentElement.animate([{ transform: 'translateY(-26px) scale(.97, 1.03)' }, { transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.34, 1.7, .56, 1)' })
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
  const gente = ['camila.move', 'felipe.codes', 'marli.horta', 'davi.barista', 'ana.souza', 'igor.balcao', 'bia.confeita', 'rodrigo.trilhas', 'lorena.filme', 'lucas.corre', 'theo.ribeiro']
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
