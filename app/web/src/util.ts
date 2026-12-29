import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { AURAS, type Aura } from '../../shared/dominio.ts'
import { NOME } from '../../shared/marca.ts'

const curto = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 })
export const contar = (n: number) => curto.format(n)
export const plural = (n: number, um: string, varios: string) => `${contar(n)} ${n === 1 ? um : varios}`

export function haQuanto(t: number) {
  const min = Math.max(0, (Date.now() - t) / 60_000)
  if (min < 1) return 'agora'
  if (min < 60) return `${Math.floor(min)} min`
  if (min < 1440) return `${Math.floor(min / 60)} h`
  if (min < 10_080) return `${Math.floor(min / 1440)} d`
  return new Date(t).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }).replace('.', '')
}
/** "agora", "há 3 dias" ou "em 17 de dez", para usar no meio da frase. */
export function desde(t: number) {
  const min = (Date.now() - t) / 60_000
  if (min < 1) return 'agora'
  if (min < 60) return `há ${Math.floor(min)} min`
  if (min < 1440) return `há ${plural(Math.floor(min / 60), 'hora', 'horas')}`
  return min < 10_080 ? `há ${plural(Math.floor(min / 1440), 'dia', 'dias')}` : `em ${haQuanto(t)}`
}
export const dia = (t: number) => new Date(t).toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short' }).replaceAll('.', '')
export const hora = (t: number) => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
export function faltam(t: number) {
  const h = (t - Date.now()) / 3_600_000
  if (h < 0) return 'prazo vencido'
  if (h < 1) return 'menos de 1 hora'
  if (h < 24) return plural(Math.floor(h), 'hora', 'horas')
  const [a, b] = [new Date(), new Date(t)].map((d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime())
  return plural(Math.max(1, Math.round((b - a) / 86_400_000)), 'dia', 'dias')
}
export function mesAno(s: string) {
  const [a, m] = s.split('-')
  return m ? new Date(Number(a), Number(m) - 1).toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' }).replace('.', '').replace(' de ', ' ') : a
}

/** Preto ou branco, o que ler melhor em cima da aura. */
export function textoSobre(cor: string) {
  const c = [1, 3, 5].map((i) => parseInt(cor.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  const l = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
  return 1.05 / (l + 0.05) > (l + 0.05) / 0.0567 ? '#FFFFFF' : '#16181D'
}
export function estiloAura(c: Aura) {
  return { '--aura': AURAS[c], '--sobre-aura': textoSobre(AURAS[c]) } as React.CSSProperties
}

export function criarLoja<T>(inicial: T) {
  let valor = inicial
  const ouvintes = new Set<() => void>()
  return {
    ler: () => valor,
    mudar(novo: T | ((v: T) => T)) {
      valor = typeof novo === 'function' ? (novo as (v: T) => T)(valor) : novo
      ouvintes.forEach((o) => o())
    },
    ouvir(o: () => void) {
      ouvintes.add(o)
      return () => { ouvintes.delete(o) }
    },
  }
}
export type Loja<T> = ReturnType<typeof criarLoja<T>>
export const useLoja = <T,>(l: Loja<T>) => useSyncExternalStore(l.ouvir, l.ler)

/** `inicial` é o que a tela já sabe: aparece na hora, enquanto a versão completa chega. */
export function useBusca<T>(fn: (() => Promise<T>) | null, chaves: unknown[], inicial: T | null = null) {
  const [estado, setEstado] = useState<{ dados: T | null; erro: Error | null; carregando: boolean }>({ dados: inicial, erro: null, carregando: !!fn })
  const vez = useRef(0)
  const buscar = useCallback(async (silencioso = false) => {
    if (!fn) return
    const minha = ++vez.current
    if (!silencioso) setEstado((e) => ({ ...e, erro: null, carregando: true }))
    try {
      const dados = await fn()
      if (minha === vez.current) setEstado({ dados, erro: null, carregando: false })
    } catch (erro) {
      if (minha === vez.current) setEstado((e) => ({ ...e, erro: erro as Error, carregando: false }))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, chaves)
  useEffect(() => { buscar(); return () => { vez.current++ } }, [buscar])
  const mudar = useCallback((f: (d: T) => T) => setEstado((e) => (e.dados == null ? e : { ...e, dados: f(e.dados) })), [])
  return { ...estado, recarregar: buscar, mudar }
}

export function useMidia(consulta: string) {
  const [bate, setBate] = useState(() => matchMedia(consulta).matches)
  useEffect(() => {
    const m = matchMedia(consulta)
    const f = () => setBate(m.matches)
    f()
    m.addEventListener('change', f)
    return () => m.removeEventListener('change', f)
  }, [consulta])
  return bate
}
export const useLargo = () => useMidia('(min-width: 960px)')
export const semMovimento = () => matchMedia('(prefers-reduced-motion: reduce)').matches

export function useTitulo(titulo: string) {
  useEffect(() => { document.title = titulo ? `${titulo} | ${NOME}` : `${NOME}: mostre o que você faz` }, [titulo])
}

// Sons do pulo e do match, feitos na hora. Nada de arquivo para baixar.
let ctx: AudioContext | null = null
function nota(freq: number, quando: number, dura: number, tipo: OscillatorType = 'square', volume = 0.05) {
  ctx ??= new AudioContext()
  const o = ctx.createOscillator()
  const g = ctx.createGain()
  const t = ctx.currentTime + quando
  o.type = tipo
  o.frequency.value = freq
  g.gain.setValueAtTime(0, t)
  g.gain.linearRampToValueAtTime(volume, t + 0.008)
  g.gain.setValueAtTime(volume, t + dura - 0.02)
  g.gain.linearRampToValueAtTime(0, t + dura)
  o.connect(g).connect(ctx.destination)
  o.start(t)
  o.stop(t + dura)
}
export const som = {
  /** Som do pano esticando enquanto a pessoa segura. Devolve a função que corta o som. */
  carregar(segundos: number) {
    try {
      ctx ??= new AudioContext()
      const o = ctx.createOscillator()
      const g = ctx.createGain()
      const t = ctx.currentTime
      o.type = 'triangle'
      o.frequency.setValueAtTime(330, t)
      o.frequency.exponentialRampToValueAtTime(110, t + segundos)
      g.gain.setValueAtTime(0.0001, t)
      g.gain.exponentialRampToValueAtTime(0.06, t + segundos)
      o.connect(g).connect(ctx.destination)
      o.start(t)
      return () => { try { g.gain.cancelScheduledValues(0); g.gain.setTargetAtTime(0, ctx!.currentTime, 0.015); o.stop(ctx!.currentTime + 0.1) } catch {} }
    } catch { return () => {} }
  },
  pulo() { try { [262, 392, 587, 880].forEach((f, i) => nota(f, i * 0.045, 0.07 + i * 0.03, 'triangle', 0.09)); navigator.vibrate?.([16, 40, 34]) } catch {} },
  match() { try { [659, 880, 1108, 1318].forEach((f, i) => nota(f, i * 0.08, 0.24, 'triangle', 0.08)); navigator.vibrate?.([20, 40, 20, 40, 60]) } catch {} },
  negado() { try { nota(196, 0, 0.24, 'sawtooth', 0.04); navigator.vibrate?.(120) } catch {} },
  toque() { try { nota(520, 0, 0.06, 'triangle', 0.07); navigator.vibrate?.(12) } catch {} },
}
