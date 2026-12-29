import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'wouter'
import { ChatTeardropDotsIcon, CheckIcon } from '@phosphor-icons/react'
import type { PerfilMini } from '../../../shared/dominio.ts'
import { NOME } from '../../../shared/marca.ts'
import { Cama, calmo } from '../../../../assets/cama.js'
import { conversarCom, desquerer, pulo, querer, useEu } from '../estado.ts'
import { estiloAura, som, useLoja } from '../util.ts'
import { Foto } from './comum.tsx'

const TEMPO = 700

// Depois do disparo o dedo ainda está na tela, e o botão embaixo dele já é outro.
// O clique que nasce ao soltar é descartado; só vale o que começa com um toque novo.
let preso = false
addEventListener('pointerdown', () => { preso = false }, true)
addEventListener('click', (e) => { if (!preso || e.detail === 0) return; preso = false; e.preventDefault(); e.stopPropagation() }, true)

/** O Tezinho: um "t" em que a trave é o pano, e alguém pulando na ponta dela. */
export const Simbolo = ({ className = '' }: { className?: string }) => (
  <svg className={`simbolo ${className}`} viewBox="0 0 100 100" aria-hidden="true"><path className="haste" d="M43 15v49c0 14 8 20 22 20" /><path className="pano-t" d="M14 34c9 8 18 11 29 11s28-3 43-13" /><circle cx="74" cy="14" r="10" /></svg>
)
export const Marca = () => <><Simbolo /><span>{NOME.toLowerCase()}</span></>

/** Panos que estão na tela agora. Quem segura um botão puxa todos eles. */
export const panos = new Set<Cama>()
function noPano(x: number, f: (c: Cama, x: number) => void) {
  for (const c of panos) { const r = (c as unknown as { svg: SVGSVGElement }).svg.getBoundingClientRect(); if (x >= r.left && x <= r.right && r.bottom > 0 && r.top < innerHeight) f(c, x - r.left) }
}

/**
 * Segurar afunda o pano; no fundo, ele solta e joga. Enter, Espaço e leitor de tela disparam direto.
 * Um toque curto ensina a segurar.
 */
export function BotaoPulo({ texto, aoDisparar, className = '' }: { texto: string; aoDisparar: () => Promise<unknown>; className?: string }) {
  const [fase, setFase] = useState<'pronto' | 'carregando' | 'mandando'>('pronto')
  const [dica, setDica] = useState(false)
  const r = useRef({ relogio: 0, quadro: 0, calar: () => {}, ativo: false, x: 0, y: 0 })
  const parar = () => {
    clearTimeout(r.current.relogio); cancelAnimationFrame(r.current.quadro)
    r.current.calar(); r.current.calar = () => {}; r.current.ativo = false
    for (const c of panos) c.soltar()
  }
  useEffect(() => parar, [])
  useEffect(() => { if (!dica) return; const t = setTimeout(() => setDica(false), 1800); return () => clearTimeout(t) }, [dica])

  async function disparar() {
    parar()
    for (const c of panos) for (const b of c.corpos) if (!b.preso) b.vy = -1150
    setFase('mandando')
    await aoDisparar()
    setFase('pronto')
  }
  const largar = (toque: boolean) => {
    if (!r.current.ativo) return
    parar()
    setFase('pronto')
    if (toque) setDica(true)
  }
  const miolo = fase === 'mandando' ? 'Enviando' : dica ? 'Segure até encher' : texto
  return (
    <button type="button" className={`botao-pulo ${fase} ${dica ? 'dica' : ''} ${className}`} disabled={fase === 'mandando'} style={{ '--tempo': `${TEMPO}ms` } as React.CSSProperties}
      aria-label={`${texto}. Segure para enviar, ou aperte Enter`}
      onPointerDown={(e) => {
        if (e.button) return
        const x = e.clientX
        const ini = performance.now()
        const afundar = (t: number) => {
          const p = Math.min(1, Math.max(0, (t - ini) / TEMPO))
          noPano(x, (c, onde) => c.puxar(onde, 6 + 40 * p, 34))
          r.current.quadro = requestAnimationFrame(afundar)
        }
        r.current = { relogio: window.setTimeout(() => { preso = true; disparar() }, TEMPO), quadro: calmo() ? 0 : requestAnimationFrame(afundar), calar: som.carregar(TEMPO / 1000), ativo: true, x, y: e.clientY }
        setDica(false)
        setFase('carregando')
      }}
      onPointerMove={(e) => { if (r.current.ativo && Math.hypot(e.clientX - r.current.x, e.clientY - r.current.y) > 24) largar(false) }}
      onPointerUp={() => largar(true)} onPointerCancel={() => largar(false)} onPointerLeave={() => largar(false)}
      onContextMenu={(e) => e.preventDefault()}
      onClick={(e) => { if (e.detail === 0 && fase === 'pronto') disparar() }}>
      <span>{miolo}</span>
      {fase === 'carregando' && <span className="carga" aria-hidden="true">{miolo}</span>}
    </button>
  )
}

/** Interesse em uma pessoa ou empresa: o pulo, depois "enviado", depois conversa. */
export function Interesse({ p, postId, aoMudar, className = '' }: { p: PerfilMini; postId?: number; aoMudar?: (x: Pick<PerfilMini, 'euQuero' | 'match'>) => void; className?: string }) {
  const eu = useEu()
  const [, ir] = useLocation()
  if (p.id === eu?.id) return null
  if (p.match) return <button className={`botao claro pulo-feito ${className}`} onClick={async () => { const onde = await conversarCom(p.handle); if (onde) ir(onde) }}><ChatTeardropDotsIcon weight="fill" />Conversar</button>
  if (p.euQuero) return <button className={`botao claro pulo-feito ${className}`} title="Toque para retirar" onClick={async () => { if (await desquerer(p)) aoMudar?.({ euQuero: false, match: false }) }}><CheckIcon weight="bold" />Interesse enviado</button>
  return <BotaoPulo className={className} texto="Tenho interesse" aoDisparar={async () => { const r = await querer(p, postId); if (r) aoMudar?.(r) }} />
}

/** A sua foto sai voando do pano. Some sozinho. */
function Enviado({ titulo, texto }: { titulo: string; texto: string }) {
  const eu = useEu()
  const svg = useRef<SVGSVGElement>(null)
  const foto = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const aviso = svg.current!.closest<HTMLElement>('[popover]')!
    if (!aviso.matches(':popover-open')) aviso.showPopover()
    const c = new Cama(svg.current!, { linha: innerHeight * 0.5, soltura: 260 })
    if (calmo()) return () => c.fim()
    c.puxar(c.w / 2, 90, 60)
    const b = c.por({ el: foto.current, x: c.w / 2, y: innerHeight * 0.5 + 26, r: 58, massa: 500, preso: true })
    const t = setTimeout(() => { c.soltar(); b.preso = false; b.vy = -1500; b.vx = (Math.random() - 0.5) * 120 }, 180)
    return () => { clearTimeout(t); c.fim() }
  }, [])
  return (
    <div className="enviado">
      <svg ref={svg} className="pano" aria-hidden="true"><path /></svg>
      <div ref={foto} className="voador">{eu && <Foto p={eu} largura={116} />}</div>
      <div className="enviado-texto"><b>{titulo}</b><p>{texto}</p></div>
    </div>
  )
}

/** Deu match: as duas fotos caem, se batem no ar e ficam pulando juntas. */
function Match({ quem, titulo, texto, abrir, fechar }: { quem: PerfilMini; titulo: string; texto: string; abrir: () => void; fechar: () => void }) {
  const eu = useEu()!
  const svg = useRef<SVGSVGElement>(null)
  const [a, b] = [useRef<HTMLDivElement>(null), useRef<HTMLDivElement>(null)]
  useEffect(() => {
    const tela = svg.current!.closest('dialog')!
    if (!tela.open) tela.showModal()
    const linha = Math.min(innerHeight * 0.42, 400)
    const c = new Cama(svg.current!, { linha, soltura: 240, pulo: 0.45 })
    const r = Math.min(84, innerWidth * 0.19)
    const meio = c.w / 2
    for (const [i, el] of [a.current!, b.current!].entries()) {
      el.style.setProperty('--l', `${r * 2}px`)
      const lado = i ? 1 : -1
      c.por({ el, x: meio + lado * Math.min(c.w * 0.36, 300), y: calmo() ? linha - r : -r - i * 90, vx: -lado * 210, vy: 200, r, massa: 420, solido: true, paredes: true, reto: true })
    }
    // Um puxão leve para o centro mantém os dois perto do meio do pano.
    const t = setInterval(() => { for (const q of c.corpos) q.vx += (meio + (q === c.corpos[0] ? -r : r) * 1.02 - q.x) * 0.35 }, 60)
    return () => { clearInterval(t); c.fim() }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="match-tela" style={estiloAura(quem.aura)}>
      <svg ref={svg} className="pano" aria-hidden="true"><path /></svg>
      <div ref={a} className="voador"><Foto p={eu} largura={160} /></div>
      <div ref={b} className="voador"><Foto p={quem} largura={160} /></div>
      <div className="match-texto">
        <h2>{titulo}</h2>
        <p>{texto}</p>
        <button className="botao grande" onClick={abrir}>Mandar mensagem</button>
        <button className="botao claro grande" onClick={fechar}>Continuar vendo</button>
      </div>
    </div>
  )
}

/** Mora na raiz do app: o aviso de interesse enviado e a tela do match passam por cima de tudo. */
export function Pulos() {
  const r = useLoja(pulo)
  const eu = useEu()
  const [, ir] = useLocation()
  const aviso = useRef<HTMLDivElement>(null)
  const tela = useRef<HTMLDialogElement>(null)
  const fechar = () => pulo.mudar(null)
  useEffect(() => {
    const [a, t] = [aviso.current!, tela.current!]
    if (r?.tipo === 'match') { if (!t.open) t.showModal(); return }
    if (t.open) t.close()
    if (!r) { if (a.matches(':popover-open')) a.hidePopover(); return }
    if (!a.matches(':popover-open')) a.showPopover()
    const relogio = setTimeout(fechar, 1900)
    return () => clearTimeout(relogio)
  }, [r])
  return <>
    <div ref={aviso} popover="manual" className="aviso-pulo" role="status">{r?.tipo === 'enviado' && <Enviado key={r.texto} titulo={r.titulo} texto={r.texto} />}</div>
    <dialog ref={tela} className="match" aria-label="Deu match" onClose={fechar} onCancel={fechar}>
      {r?.tipo === 'match' && eu && r.quem && <Match quem={r.quem} titulo={r.titulo} texto={r.texto} abrir={() => { fechar(); ir(`/recados/${r.conversaId}`) }} fechar={fechar} />}
    </dialog>
  </>
}
