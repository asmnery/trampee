import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { useLocation } from 'wouter'
import { CheckIcon, WarningIcon, XIcon } from '@phosphor-icons/react'
import type { Aura, PerfilMini } from '../../../shared/dominio.ts'
import { seguir, toques } from '../estado.ts'
import { estiloAura, useLoja } from '../util.ts'

const iniciais = (nome: string) => nome.split(/\s+/).filter(Boolean).slice(0, 2).map((n) => n[0]).join('').toUpperCase()

/** Foto redonda com anel na aura da pessoa. Empresa tem canto reto, para não confundir. */
export function Foto({ p, largura = 40 }: { p: { nome: string; foto: string | null; aura: Aura; tipo?: 'pessoa' | 'empresa' }; largura?: number }) {
  return (
    <span className={`foto ${p.tipo === 'empresa' ? 'de-empresa' : ''}`} style={{ ...estiloAura(p.aura), '--l': `${largura}px` } as React.CSSProperties} aria-hidden="true">
      {p.foto ? <img src={p.foto} alt="" loading="lazy" draggable={false} /> : <b>{iniciais(p.nome)}</b>}
    </span>
  )
}

export function BotaoSeguir({ p, aoMudar, className = '' }: { p: PerfilMini; aoMudar?: (sigo: boolean) => void; className?: string }) {
  const [sigo, setSigo] = useState(p.euSigo)
  useEffect(() => setSigo(p.euSigo), [p.euSigo])
  return (
    <button className={`botao vidro ${sigo ? 'sigo' : ''} ${className}`} aria-pressed={sigo} onClick={async () => {
      const novo = await seguir({ ...p, euSigo: sigo })
      if (novo !== sigo) { setSigo(novo); aoMudar?.(novo) }
    }}>{sigo ? 'Seguindo' : 'Seguir'}</button>
  )
}

/** O miolo de uma tela. */
export const Placa = ({ children, className = '' }: { children: ReactNode; className?: string }) => <section className={`placa ${className}`}>{children}</section>

/** Painel que sobe no celular e abre na lateral no computador. */
export function Folha({ aberta, aoFechar, titulo, children, rodape, className = '', cor }: {
  aberta: boolean; aoFechar: () => void; titulo: string; children: ReactNode; rodape?: ReactNode; className?: string; cor?: Aura
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  const arrasto = useRef({ y: 0, d: 0, ativo: false })
  useEffect(() => {
    const d = ref.current!
    if (aberta && !d.open) d.showModal()
    if (!aberta && d.open) d.close()
  }, [aberta])
  if (!aberta) return <dialog ref={ref} className="folha" />
  return (
    <dialog ref={ref} className={`folha ${className}`} style={cor && estiloAura(cor)} aria-labelledby={id} onClose={aoFechar} onCancel={(e) => { e.preventDefault(); aoFechar() }}
      onClick={(e) => e.target === ref.current && aoFechar()}>
      <div className="folha-corpo">
        <header
          onPointerDown={(e) => {
            if ((e.target as Element).closest('button') || matchMedia('(min-width: 960px)').matches) return
            arrasto.current = { y: e.clientY, d: 0, ativo: true }
            e.currentTarget.setPointerCapture(e.pointerId)
          }}
          onPointerMove={(e) => {
            const a = arrasto.current
            if (!a.ativo) return
            a.d = Math.max(0, e.clientY - a.y)
            ref.current!.style.translate = `0 ${a.d}px`
          }}
          onPointerUp={() => {
            const a = arrasto.current
            if (!a.ativo) return
            a.ativo = false
            ref.current!.style.translate = ''
            if (a.d > 90) aoFechar()
          }}
        >
          <h2 id={id}>{titulo}</h2>
          <button className="icone" onClick={aoFechar} aria-label="Fechar"><XIcon weight="bold" /></button>
        </header>
        <div className="folha-rola">{children}</div>
        {rodape && <footer>{rodape}</footer>}
      </div>
    </dialog>
  )
}

export function Toques() {
  const lista = useLoja(toques)
  const [, ir] = useLocation()
  const ref = useRef<HTMLDivElement>(null)
  // popover fica acima até de uma folha aberta
  useEffect(() => {
    const el = ref.current!
    if (!lista.length) { if (el.matches(':popover-open')) el.hidePopover(); return }
    if (el.matches(':popover-open')) el.hidePopover()
    el.showPopover()
  }, [lista])
  return (
    <div ref={ref} popover="manual" className="toques" role="status" aria-live="polite">
      {lista.map((t) => {
        const corpo = <>{t.tom === 'erro' ? <WarningIcon weight="fill" /> : t.tom === 'ok' ? <CheckIcon weight="bold" /> : null}<span>{t.texto}</span></>
        return t.link
          ? <button key={t.id} className={`toque ${t.tom}`} onClick={() => { ir(t.link!); toques.mudar((l) => l.filter((x) => x.id !== t.id)) }}>{corpo}</button>
          : <div key={t.id} className={`toque ${t.tom}`}>{corpo}</div>
      })}
    </div>
  )
}

export function Vazio({ titulo, children, acao }: { titulo: string; children?: ReactNode; acao?: ReactNode }) {
  return <div className="vazio"><h2>{titulo}</h2>{children && <p>{children}</p>}{acao}</div>
}
export function Falhou({ erro, tentar }: { erro: Error; tentar: () => void }) {
  return <Vazio titulo="Não carregou" acao={<button className="botao" onClick={() => tentar()}>Tentar de novo</button>}>{erro.message}</Vazio>
}
export const Carregando = ({ linhas = 5, cartoes }: { linhas?: number; cartoes?: boolean }) => (
  <div className={`carregando ${cartoes ? 'de-cartoes' : ''}`} role="status" aria-label="Carregando">{Array.from({ length: cartoes ? 4 : linhas }, (_, i) => <i key={i} />)}</div>
)

export function Campo({ rotulo, dica, children, opcional }: { rotulo: string; dica?: ReactNode; children: ReactNode; opcional?: boolean }) {
  return <label className="campo"><span>{rotulo}{opcional && <em> (se quiser)</em>}</span>{children}{dica && <small>{dica}</small>}</label>
}

/** Escreve e aperta Enter ou vírgula para virar etiqueta. */
export function Etiquetas({ rotulo, valor, aoMudar, max, sugestoes = [], exemplo, dica }: {
  rotulo: string; valor: string[]; aoMudar: (v: string[]) => void; max: number; sugestoes?: string[]; exemplo?: string; dica?: string
}) {
  const [texto, setTexto] = useState('')
  const id = useId()
  const tem = (t: string) => valor.some((v) => v.toLowerCase() === t.toLowerCase())
  const juntar = (bruto: string) => {
    const novas = bruto.split(',').map((t) => t.trim().slice(0, 30)).filter((t) => t.length > 1 && !tem(t))
    if (novas.length) aoMudar([...valor, ...novas].slice(0, max))
    setTexto('')
  }
  const livres = sugestoes.filter((s) => !tem(s)).slice(0, 8)
  return (
    <div className="campo">
      <label htmlFor={id}>{rotulo}</label>
      <div className="etiquetas">
        {valor.map((v) => (
          <span key={v} className="etiqueta">{v}<button type="button" aria-label={`Tirar ${v}`} onClick={() => aoMudar(valor.filter((x) => x !== v))}><XIcon weight="bold" /></button></span>
        ))}
        {valor.length < max && <input id={id} value={texto} placeholder={valor.length ? '' : exemplo} enterKeyHint="done"
          onChange={(e) => (e.target.value.includes(',') ? juntar(e.target.value) : setTexto(e.target.value))}
          onKeyDown={(e) => {
            if (e.key === 'Enter') { e.preventDefault(); juntar(texto) }
            if (e.key === 'Backspace' && !texto) aoMudar(valor.slice(0, -1))
          }}
          onBlur={() => juntar(texto)} />}
      </div>
      {livres.length > 0 && valor.length < max && (
        <div className="fichas">{livres.map((s) => <button type="button" key={s} className="ficha" onClick={() => juntar(s)}>+ {s}</button>)}</div>
      )}
      <small>{dica ?? `Aperte Enter depois de cada uma. Até ${max}.`}</small>
    </div>
  )
}

/** Uma escolha só, em botões. */
export function Escolha<T extends string>({ rotulo, valor, opcoes, aoMudar }: { rotulo: string; valor: T; opcoes: readonly (readonly [T, ReactNode])[]; aoMudar: (v: T) => void }) {
  const nome = useId()
  return (
    <fieldset className="campo escolha">
      <legend>{rotulo}</legend>
      <div className="fichas">
        {opcoes.map(([v, texto]) => (
          <label key={v} className="ficha"><input type="radio" name={nome} checked={valor === v} onChange={() => aoMudar(v)} />{texto}</label>
        ))}
      </div>
    </fieldset>
  )
}
