/*
  A cama elástica: o pano que afunda, estica e devolve. É a marca do Trampee em movimento.
  O site e o aplicativo usam este mesmo arquivo.

  O pano é uma linha de pontos ligados por molas. Corpos (a bolinha do vídeo, uma foto, um cartão)
  caem nele, afundam conforme o peso e são jogados de volta. Quando tudo para, a conta para junto.
*/
const PASSO = 1 / 240
const GRAVIDADE = 2400
const CONTATO = 900
const vivas = new Set()
let quadro = 0
let antes = 0
export const calmo = () => matchMedia('(prefers-reduced-motion: reduce)').matches

function girar(agora) {
  const dt = Math.min(0.034, (agora - antes) / 1000 || 0.016)
  antes = agora
  for (const c of vivas) if (!c.andar(dt)) vivas.delete(c)
  quadro = vivas.size ? requestAnimationFrame(girar) : 0
}
function acordar(c) {
  vivas.add(c)
  if (!quadro) { antes = performance.now(); quadro = requestAnimationFrame(girar) }
}

export class Cama {
  /**
   * svg: elemento com um <path>. A linha fica em `linha` px do topo dele.
   * lado: 'baixo' pinta do pano para baixo, 'cima' pinta do pano para cima.
   */
  constructor(svg, { linha = 0, lado = 'baixo', firmeza = 900, soltura = 320, freio = 4, pulo = 0.3 } = {}) {
    this.svg = svg
    this.tinta = svg.querySelector('path')
    Object.assign(this, { linha, lado, firmeza, soltura, freio, pulo })
    this.corpos = []
    this.puxoes = new Map()
    this.sono = 0
    this.y = new Float64Array(2)
    this.v = new Float64Array(2)
    this.medir()
    this.olho = new ResizeObserver(() => this.medir())
    this.olho.observe(svg)
  }

  medir() {
    const r = this.svg.getBoundingClientRect()
    this.w = Math.max(1, (this.svg.clientWidth || r.width))
    this.h = this.svg.clientHeight || r.height
    const n = Math.max(28, Math.min(96, Math.round(this.w / 13)))
    if (n !== this.y.length) { this.y = new Float64Array(n); this.v = new Float64Array(n); this.a = new Float64Array(n) }
    this.dx = this.w / (n - 1)
    this.mexer()
  }

  /** Volta a calcular. Com movimento reduzido, resolve tudo de uma vez e mostra só o resultado. */
  mexer() {
    this.sono = 0
    if (calmo()) { for (let i = 0; i < 900; i++) this.passo(); this.desenhar(); return }
    acordar(this)
  }

  mudarLinha(y) { if (Math.abs(y - this.linha) > 0.4) { this.linha = y; this.mexer() } }
  /** Pancada no pano: velocidade em px/s, positiva para baixo. */
  bater(x, forca, largura = 46) {
    for (let i = 1; i < this.y.length - 1; i++) this.v[i] += forca * Math.exp(-(((i * this.dx - x) / largura) ** 2))
    this.mexer()
  }
  /** Segura o pano num ponto, naquela profundidade, até `soltar`. */
  puxar(x, fundo, largura = 26, quem = 'dedo') { this.puxoes.set(quem, { x, fundo, largura }); this.mexer() }
  soltar(quem = 'dedo') { if (this.puxoes.delete(quem)) this.mexer() }
  /** { el, x, y, vx, vy, r, massa, ry, guiado, cartao, solido } */
  por(corpo) {
    const c = { vx: 0, vy: 0, giro: 0, ry: corpo.r, massa: corpo.r * 11, ...corpo }
    this.corpos.push(c)
    this.mexer()
    return c
  }
  tirar(corpo) { this.corpos = this.corpos.filter((c) => c !== corpo); this.mexer() }
  altura(x) {
    const p = Math.max(0, Math.min(this.y.length - 1.001, x / this.dx))
    const i = Math.floor(p)
    return this.linha + this.y[i] * (1 - p + i) + this.y[i + 1] * (p - i)
  }

  passo() {
    const { y, v, a, dx, corpos } = this
    const n = y.length
    const T = (this.firmeza / dx) ** 2
    for (let i = 1; i < n - 1; i++) a[i] = T * (y[i - 1] + y[i + 1] - 2 * y[i]) - this.soltura * y[i] - this.freio * v[i] + 26 * (v[i - 1] + v[i + 1] - 2 * v[i])
    for (const p of this.puxoes.values()) for (let i = 1; i < n - 1; i++) {
      const w = Math.exp(-(((i * dx - p.x) / p.largura) ** 2))
      if (w > 0.01) a[i] += w * (2600 * (p.fundo - y[i]) - 40 * v[i])
    }
    for (const c of corpos) {
      if (c.preso) continue
      c.vy += GRAVIDADE * PASSO
      const dentro = c.x > -c.r && c.x < this.w + c.r
      const fundo = dentro ? c.y + c.ry - this.altura(c.x) : 0
      if (fundo > 0 && fundo < c.ry + 90) {
        // Na volta o pano empurra mais do que recebeu, senão a onda leva a energia embora e nada pula.
        const f = CONTATO * fundo * (c.vy < -30 ? 1 + this.pulo : 1) + 5 * Math.max(0, c.vy)
        c.vy -= f * PASSO
        c.vx *= 1 - 0.5 * PASSO
        const largo = Math.max(dx * 0.9, c.r * 0.6)
        const forca = (f * c.massa) / (largo * 1.7725)
        const i0 = Math.max(1, Math.floor((c.x - largo * 3) / dx))
        const i1 = Math.min(n - 2, Math.ceil((c.x + largo * 3) / dx))
        for (let i = i0; i <= i1; i++) a[i] += forca * Math.exp(-(((i * dx - c.x) / largo) ** 2))
        const inclina = (this.altura(c.x + 14) - this.altura(c.x - 14)) / 28
        if (!c.guiado) c.vx += inclina * f * 0.55 * PASSO
        c.tomba = Math.atan(inclina)
      } else c.tomba = 0
      if (c.guiado) { const x = c.guiado(); c.giro += (x - c.x) / c.r; c.x = x } else { c.x += c.vx * PASSO; c.giro += (c.vx * PASSO) / c.r }
      c.y += c.vy * PASSO
      if (c.paredes) {
        if (c.x < c.r) { c.x = c.r; c.vx = Math.abs(c.vx) * 0.6 }
        if (c.x > this.w - c.r) { c.x = this.w - c.r; c.vx = -Math.abs(c.vx) * 0.6 }
      }
    }
    for (let i = 0; i < corpos.length; i++) for (let j = i + 1; j < corpos.length; j++) this.trombar(corpos[i], corpos[j])
    for (let i = 1; i < n - 1; i++) { v[i] += a[i] * PASSO; y[i] += v[i] * PASSO }
  }

  trombar(p, q) {
    if (!p.solido || !q.solido) return
    const ex = q.x - p.x
    const ey = p.cartao ? 0 : q.y - p.y
    const d = Math.hypot(ex, ey) || 0.01
    const falta = p.r + q.r - d
    if (falta <= 0) return
    const [nx, ny] = [ex / d, ey / d]
    const [ip, iq] = [p.preso ? 0 : 1 / p.massa, q.preso ? 0 : 1 / q.massa]
    const soma = ip + iq
    if (!soma) return
    p.x -= (nx * falta * ip) / soma * 0.5; p.y -= (ny * falta * ip) / soma * 0.5
    q.x += (nx * falta * iq) / soma * 0.5; q.y += (ny * falta * iq) / soma * 0.5
    const rel = (q.vx - p.vx) * nx + (q.vy - p.vy) * ny
    if (rel > 0) return
    const j = (-(1 + 0.55) * rel) / soma
    p.vx -= j * ip * nx; p.vy -= j * ip * ny
    q.vx += j * iq * nx; q.vy += j * iq * ny
  }

  andar(dt) {
    if (!this.svg.isConnected) return false
    for (let n = Math.max(1, Math.round(dt / PASSO)); n > 0; n--) this.passo()
    this.desenhar()
    let agito = 0
    for (let i = 0; i < this.v.length; i++) agito = Math.max(agito, Math.abs(this.v[i]))
    for (const c of this.corpos) agito = Math.max(agito, c.guiado?.andando ? 99 : 0, c.preso ? 0 : Math.abs(c.vy) * 0.6, Math.abs(c.vx))
    this.sono = agito < 2.2 ? this.sono + 1 : 0
    return this.sono < 24
  }

  desenhar() {
    const { y, dx, linha, w } = this
    const n = y.length
    const f = (q) => q.toFixed(1)
    let d = `M0 ${f(linha + y[0])}`
    for (let i = 1; i < n - 1; i++) d += `Q${f(i * dx)} ${f(linha + y[i])} ${f((i + 0.5) * dx)} ${f(linha + (y[i] + y[i + 1]) / 2)}`
    const borda = this.lado === 'baixo' ? Math.max(this.h, linha) + 400 : -400
    d += `L${f(w)} ${f(linha)}V${f(borda)}H0Z`
    this.tinta.setAttribute('d', d)
    for (const c of this.corpos) {
      if (!c.el) continue
      const g = c.cartao ? (c.mostra = (c.mostra ?? 0) + ((c.tomba ?? 0) * 0.7 - (c.mostra ?? 0)) * 0.12) : c.reto ? 0 : c.giro
      c.el.style.transform = `translate3d(${f(c.x - c.r)}px, ${f(c.y - c.ry)}px, 0) rotate(${g.toFixed(3)}rad)`
    }
  }

  fim() { this.olho.disconnect(); vivas.delete(this) }
}
