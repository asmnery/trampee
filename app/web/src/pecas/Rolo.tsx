import { useCallback, useEffect, useRef, useState } from 'react'
import { CaretDownIcon, CaretUpIcon, KeyboardIcon, SpeakerHighIcon, SpeakerSlashIcon } from '@phosphor-icons/react'
import { Link } from 'wouter'
import { comSom,  corEmCena, curtir, posts, usePost } from '../estado.ts'
import { plural, semMovimento, useLoja, useMidia } from '../util.ts'
import { Slide, type Painel } from './Slide.tsx'
import { Comentarios, FolhaComentarios } from './Comentarios.tsx'
import { DetalheVaga, FolhaVaga } from './Vaga.tsx'
import { Foto } from './comum.tsx'
import { FolhaOpcoes } from './Opcoes.tsx'
import { FolhaAtalhos } from './Atalhos.tsx'

export interface Item { chave: string; id: number }

/** No computador largo, a vaga e os comentários ficam abertos ao lado do vídeo. */
function Lado({ id, aba, escolher }: { id: number; aba: 'vaga' | 'comentarios' | null; escolher: (a: 'vaga' | 'comentarios') => void }) {
  const p = usePost(id)
  if (!p) return <aside className="lado" />
  const qual = p.vaga ? aba ?? 'vaga' : 'comentarios'
  return (
    <aside className="lado" aria-label="Sobre o vídeo">
      {p.vaga && (
        <div className="segmento" role="tablist">
          <button role="tab" aria-selected={qual === 'vaga'} onClick={() => escolher('vaga')}>Vaga</button>
          <button role="tab" aria-selected={qual === 'comentarios'} onClick={() => escolher('comentarios')}>Comentários{p.comentarios > 0 && <small>{p.comentarios}</small>}</button>
        </div>
      )}
      {qual === 'vaga' && p.vaga ? <div className="lado-rola"><DetalheVaga key={p.vaga.id} vaga={p.vaga} /></div> : (
        <div className="lado-rola">
          <header className="lado-topo">
            <Link href={`/u/${p.autor.handle}`} className="pessoa-link"><Foto p={p.autor} largura={48} /><span><b>{p.autor.nome}</b><small>{p.autor.cargo}, {p.autor.cidade}</small></span></Link>
            <p>{p.legenda}</p>
            {p.tags.length > 0 && <p className="tags">{p.tags.map((t) => <Link key={t} href={`/busca?q=${encodeURIComponent(t)}`} className="tag">{t}</Link>)}</p>}
            {p.motivo && <small className="calado">Apareceu porque: {p.motivo.charAt(0).toLowerCase() + p.motivo.slice(1)}</small>}
          </header>
          <h3>{p.comentarios ? plural(p.comentarios, 'comentário', 'comentários') : 'Comentários'}</h3>
          <Comentarios key={id} postId={id} donoId={p.autor.id} aoFechar={() => {}} />
        </div>
      )}
    </aside>
  )
}

/** A rolagem vertical, usada pelo feed, pelo perfil e pelo link de um vídeo. */
export function Rolo({ itens, inicio = 0, aoMudar, aoChegarPerto, aoRemover, pausado = false }: {
  itens: Item[]; inicio?: number; aoMudar?: (i: number) => void; aoChegarPerto?: () => void; aoRemover: (filtro: (id: number) => boolean) => void; pausado?: boolean
}) {
  const caixa = useRef<HTMLDivElement>(null)
  const [ativo, setAtivo] = useState(inicio)
  const [painel, setPainel] = useState<{ id: number; tipo: Painel } | null>(null)
  const [atalhos, setAtalhos] = useState(false)
  const som = useLoja(comSom)
  const comLado = useMidia('(min-width: 1240px)')
  const [lado, setLado] = useState<{ id: number; aba: 'vaga' | 'comentarios' } | null>(null)
  // Quem passa rápido por dez vídeos não precisa carregar dez listas de comentários.
  const emCena = itens[ativo]?.id ?? 0
  const [assentado, setAssentado] = useState(emCena)
  useEffect(() => { const r = setTimeout(() => setAssentado(emCena), 200); return () => clearTimeout(r) }, [emCena])
  useEffect(() => { corEmCena.mudar(posts.ler().get(emCena)?.autor.aura ?? null) }, [emCena])
  useEffect(() => () => corEmCena.mudar(null), [])

  useEffect(() => { caixa.current?.scrollTo({ top: inicio * caixa.current.clientHeight, behavior: 'instant' }) }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Girar o celular ou redimensionar não pode trocar o vídeo que está em cena.
  const atual = useRef(ativo)
  atual.current = ativo
  useEffect(() => {
    const el = caixa.current!
    let alt = el.clientHeight
    const r = new ResizeObserver(() => { if (el.clientHeight !== alt) { alt = el.clientHeight; el.scrollTo({ top: atual.current * alt, behavior: 'instant' }) } })
    r.observe(el)
    return () => r.disconnect()
  }, [])

  const medir = useCallback(() => {
    const el = caixa.current!
    const i = Math.round(el.scrollTop / Math.max(1, el.clientHeight))
    if (i !== atual.current && i >= 0) { setAtivo(i); aoMudar?.(i) }
  }, [aoMudar])
  useEffect(() => { if (itens.length && ativo >= itens.length - 3) aoChegarPerto?.() }, [ativo, itens.length, aoChegarPerto])

  const ir = useCallback((passo: number) => {
    const el = caixa.current!
    const alvo = Math.max(0, Math.min(itens.length - 1, atual.current + passo))
    el.scrollTo({ top: alvo * el.clientHeight, behavior: semMovimento() ? 'instant' : 'smooth' })
  }, [itens.length])

  const abrir = useCallback((id: number, tipo: Painel) => {
    if (!comLado || tipo === 'opcoes') return setPainel({ id, tipo })
    setLado({ id, aba: tipo })
    if (tipo === 'comentarios') setTimeout(() => document.querySelector<HTMLInputElement>('.lado .escrever input')?.focus({ preventScroll: true }), 60)
  }, [comLado])

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]')) return
      const onde = e.target as HTMLElement
      if (onde.matches('input:not([type=range]), textarea, select')) return
      const id = itens[atual.current]?.id
      const faz: Record<string, () => void> = {
        ArrowDown: () => ir(1), j: () => ir(1), PageDown: () => ir(1), ArrowUp: () => ir(-1), k: () => ir(-1), PageUp: () => ir(-1),
        m: () => comSom.mudar((s) => !s), l: () => id && curtir(id), c: () => id && abrir(id, 'comentarios'),
        '?': () => setAtalhos(true),
      }
      if (faz[e.key]) { e.preventDefault(); faz[e.key]() }
    }
    addEventListener('keydown', tecla)
    return () => removeEventListener('keydown', tecla)
  }, [ir, itens, abrir])

  const fechar = useCallback(() => setPainel(null), [])
  const p = painel ? posts.ler().get(painel.id) : null

  return (
    <div className={`rolo ${comLado ? 'com-lado' : ''}`}>
      <div className="rolo-caixa" ref={caixa} onScroll={medir} tabIndex={-1}>
        {itens.map((it, i) => <Slide key={it.chave} id={it.id} ativo={i === ativo} perto={Math.abs(i - ativo) <= 1} pausado={pausado || painel?.tipo === 'vaga'} abrir={abrir} />)}
      </div>
      <button className="botao-som" onClick={() => comSom.mudar(!som)} aria-pressed={som} aria-label={som ? 'Tirar o som' : 'Ligar o som'}>
        {som ? <SpeakerHighIcon weight="fill" /> : <SpeakerSlashIcon weight="fill" />}{!som && <span>Ligar o som</span>}
      </button>
      <div className="setas">
        <button className="icone" onClick={() => ir(-1)} disabled={ativo === 0} aria-label="Vídeo anterior"><CaretUpIcon weight="bold" /></button>
        <button className="icone" onClick={() => ir(1)} disabled={ativo >= itens.length - 1} aria-label="Próximo vídeo"><CaretDownIcon weight="bold" /></button>
        <button className="icone ver-teclas" onClick={() => setAtalhos(true)} aria-label="Atalhos do teclado" title="Atalhos do teclado"><KeyboardIcon /></button>
      </div>
      {comLado && <Lado id={assentado} aba={lado?.id === assentado ? lado.aba : null} escolher={(aba) => setLado({ id: assentado, aba })} />}
      <FolhaComentarios postId={painel?.tipo === 'comentarios' ? painel.id : null} aoFechar={fechar} />
      <FolhaVaga vaga={painel?.tipo === 'vaga' ? p?.vaga ?? null : null} aoFechar={fechar} />
      <FolhaAtalhos aberta={atalhos} aoFechar={() => setAtalhos(false)} />
      <FolhaOpcoes post={painel?.tipo === 'opcoes' ? p ?? null : null} aoFechar={fechar} aoRemover={aoRemover} />
    </div>
  )
}
