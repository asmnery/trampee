import { memo, useEffect, useRef, useState } from 'react'
import { Link } from 'wouter'
import { BookmarkSimpleIcon, ChatCircleIcon, CheckIcon, DotsThreeIcon, HeartIcon, PlayIcon, PlusIcon, ShareFatIcon } from '@phosphor-icons/react'
import { faixaSalarial, STATUS_CANDIDATURA, TIPOS_POST, type PostDTO } from '../../../shared/dominio.ts'
import { NOME } from '../../../shared/marca.ts'
import { Cama, type Corpo } from '../../../../assets/cama.js'
import { candidatar, comSom, curtir, dizer, salvar, seguir, useEu, usePost } from '../estado.ts'
import { contar, estiloAura, useLoja } from '../util.ts'
import { Foto } from './comum.tsx'
import { BotaoPulo, Interesse, panos } from './Pulo.tsx'
import { Salario, Valor } from './Vaga.tsx'

export type Painel = 'comentarios' | 'vaga' | 'opcoes'

function registrar(id: number, ms: number, completo: boolean) {
  fetch(`/api/posts/${id}/visto`, { method: 'POST', keepalive: true, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ms: Math.round(ms), completo }) }).catch(() => {})
}

export async function compartilhar(p: PostDTO) {
  const url = `${location.origin}/app/v/${p.id}`
  const texto = p.vaga ? `${p.vaga.titulo}, ${faixaSalarial(p.vaga)}, na ${p.autor.nome}` : `${p.autor.nome}: ${p.gancho || p.legenda.slice(0, 80)}`
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    await navigator.share({ title: NOME, text: texto, url }).catch(() => {})
    return
  }
  try { await navigator.clipboard.writeText(url); dizer('Link copiado') } catch { dizer(url, 'aviso') }
}

function Acoes({ p, abrir }: { p: PostDTO; abrir: (q: Painel) => void }) {
  const eu = useEu()
  return (
    <div className="acoes">
      <div className="acao-autor">
        <Link href={`/u/${p.autor.handle}`} aria-label={`Perfil de ${p.autor.nome}`}><Foto p={p.autor} largura={48} /></Link>
        {p.autor.id !== eu?.id && <button className={p.autor.euSigo ? 'sigo' : ''} aria-pressed={p.autor.euSigo} aria-label={p.autor.euSigo ? `Deixar de seguir ${p.autor.nome}` : `Seguir ${p.autor.nome}`} onClick={() => seguir(p.autor)}>{p.autor.euSigo ? <CheckIcon weight="bold" /> : <PlusIcon weight="bold" />}</button>}
      </div>
      <button className={`acao-curtir ${p.euCurti ? 'ativo' : ''}`} aria-pressed={p.euCurti} aria-label="Curtir" onClick={() => curtir(p.id)}><i><HeartIcon weight="fill" /></i><span>{contar(p.curtidas)}</span></button>
      <button aria-label="Comentários" onClick={() => abrir('comentarios')}><i><ChatCircleIcon weight="fill" /></i><span>{contar(p.comentarios)}</span></button>
      <button className={p.euSalvei ? 'ativo' : ''} aria-pressed={p.euSalvei} aria-label="Guardar" onClick={() => salvar(p.id)}><i><BookmarkSimpleIcon weight="fill" /></i><span>{contar(p.salvos)}</span></button>
      <button aria-label="Enviar para alguém" onClick={() => compartilhar(p)}><i><ShareFatIcon weight="fill" /></i></button>
      <button aria-label="Mais opções" onClick={() => abrir('opcoes')}><i><DotsThreeIcon weight="bold" /></i></button>
    </div>
  )
}

/** O que se lê por cima do vídeo: o que é, quem é e o botão que leva à conversa. */
function Pe({ p, ativo, abrir }: { p: PostDTO; ativo: boolean; abrir: (q: Painel) => void }) {
  const eu = useEu()
  const [aberta, setAberta] = useState(false)
  useEffect(() => { if (!ativo) setAberta(false) }, [ativo])
  const v = p.vaga
  if (v) {
    const ja = v.minhaCandidatura && v.minhaCandidatura !== 'desistiu' ? v.minhaCandidatura : null
    return (
      <div className="pe de-vaga">
        <button className="pe-vaga" onClick={() => abrir('vaga')}><Salario v={v} /><b>{v.titulo}</b></button>
        <p className="pe-onde"><Link href={`/u/${p.autor.handle}`}>{p.autor.nome}</Link>{v.modelo !== 'Remoto' && `, ${v.cidade}`}. Responde em {v.prazoResposta === 1 ? '1 dia' : `${v.prazoResposta} dias`}</p>
        <div className="pe-botoes">
          <button className="botao claro ver-vaga" onClick={() => abrir('vaga')}>Ver vaga</button>
          {ja ? <Link href="/candidaturas" className="botao claro pulo-feito"><CheckIcon weight="bold" />{STATUS_CANDIDATURA[ja]}</Link>
            : eu?.tipo !== 'empresa' && v.aberta && <BotaoPulo texto="Tenho interesse" aoDisparar={() => candidatar(v)} />}
        </div>
      </div>
    )
  }
  return (
    <div className={`pe ${aberta ? 'aberto' : ''}`}>
      {p.valor != null && <Valor reais={p.valor} />}
      {p.gancho && <p className="gancho">{p.gancho}</p>}
      <p className="pe-quem"><Link href={`/u/${p.autor.handle}`}><b>{p.autor.nome}</b> <span>{p.autor.cargo}</span></Link></p>
      <button className="pe-texto" aria-expanded={aberta} onClick={() => setAberta(!aberta)}><span>{p.legenda || p.gancho}</span><em>{aberta ? 'menos' : 'mais'}</em></button>
      {aberta && <p className="porque">{p.tags.map((t) => <Link key={t} href={`/busca?q=${encodeURIComponent(t)}`} className="tag">{t}</Link>)}{p.motivo && <span>Apareceu porque: {p.motivo.charAt(0).toLowerCase() + p.motivo.slice(1)}</span>}</p>}
      <div className="pe-botoes"><Interesse p={p.autor} postId={p.id} /></div>
    </div>
  )
}

export const Slide = memo(function Slide({ id, ativo, perto, pausado, abrir }: {
  id: number; ativo: boolean; perto: boolean; pausado: boolean; abrir: (id: number, q: Painel) => void
}) {
  const p = usePost(id)
  const som = useLoja(comSom)
  const v = useRef<HTMLVideoElement>(null)
  const barra = useRef<HTMLInputElement>(null)
  const svg = useRef<SVGSVGElement>(null)
  const bolinha = useRef<HTMLElement>(null)
  const pano = useRef<{ c: Cama; b: Corpo } | null>(null)
  const [parado, setParado] = useState(false)
  const [rapido, setRapido] = useState(false)
  const [coracoes, setCoracoes] = useState<{ id: number; x: number; y: number; giro: number }[]>([])
  const conta = useRef({ ms: 0, antes: 0, completo: false })
  const toque = useRef({ quando: 0, espera: 0, segura: 0, segurou: false, x: 0, y: 0 })

  // Tocar, pausar e tentar com som. Navegador que barra o som toca mudo e mostra o botão.
  useEffect(() => {
    const el = v.current
    if (!el) return
    if (ativo && !pausado && !parado) {
      el.muted = !comSom.ler()
      el.play().catch((e) => {
        if (e.name !== 'NotAllowedError') return
        comSom.mudar(false)
        el.muted = true
        el.play().catch(() => setParado(true))
      })
    } else el.pause()
  }, [ativo, pausado, parado, perto])
  useEffect(() => { if (v.current) v.current.muted = !som }, [som])
  useEffect(() => { if (v.current) v.current.playbackRate = rapido ? 2 : 1 }, [rapido])

  // Espaço pausa e continua. Com o foco num botão ou campo, o espaço é dele.
  useEffect(() => {
    if (!ativo || pausado) return
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== ' ' || e.repeat || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]')) return
      if ((e.target as HTMLElement).closest('button, a, textarea, select, input:not([type=range])')) return
      e.preventDefault()
      setParado((q) => !q)
    }
    addEventListener('keydown', tecla)
    return () => removeEventListener('keydown', tecla)
  }, [ativo, pausado])

  // O pano só existe para o vídeo em cena. A bolinha rola por ele conforme o vídeo anda.
  useEffect(() => {
    if (!ativo || !svg.current) return
    const c = new Cama(svg.current, { linha: 0, soltura: 200 })
    const R = 9
    let x = R + 6
    let lido = 0
    let alvo = x
    const guiado: NonNullable<Corpo['guiado']> = () => {
      const agora = performance.now()
      if (agora - lido > 10) {
        lido = agora
        const el = v.current
        const parte = el?.duration ? el.currentTime / el.duration : 0
        const novo = R + 6 + parte * (c.w - 2 * R - 12)
        if (novo < alvo - c.w * 0.5) b.vy = -760 // o vídeo recomeçou: a bolinha pula de volta
        alvo = novo
        guiado.andando = !!el && !el.paused
      }
      return (x += (alvo - x) * 0.018)
    }
    const b = c.por({ el: bolinha.current, x, y: -150, r: R, massa: 135, guiado })
    pano.current = { c, b }
    panos.add(c)
    c.bater(c.w * 0.5, 620, c.w * 0.3)
    return () => { panos.delete(c); c.fim(); pano.current = null }
  }, [ativo, !!p])

  // Conta o tempo visto enquanto o vídeo está em cena e manda ao sair.
  useEffect(() => {
    if (!ativo) return
    conta.current = { ms: 0, antes: 0, completo: false }
    let mandou = false
    const mandar = () => {
      const c = conta.current
      if (mandou || c.ms < 150) return
      mandou = true
      registrar(id, c.ms, c.completo)
    }
    const sumiu = () => document.visibilityState === 'hidden' && mandar()
    document.addEventListener('visibilitychange', sumiu)
    return () => {
      document.removeEventListener('visibilitychange', sumiu)
      mandar()
      setParado(false)
      if (v.current) v.current.currentTime = 0
    }
  }, [ativo, id])

  if (!p) return <section className="slide" data-id={id} />

  const curtirAqui = (x: number, y: number) => {
    curtir(id, true)
    if (pano.current) { pano.current.b.vy = -720; pano.current.c.bater(x, 520) }
    const c = { id: performance.now(), x, y, giro: -18 + Math.random() * 36 }
    setCoracoes((l) => [...l.slice(-4), c])
    setTimeout(() => setCoracoes((l) => l.filter((q) => q.id !== c.id)), 950)
  }
  const soltar = () => { clearTimeout(toque.current.segura); if (toque.current.segurou) setRapido(false) }

  return (
    <section className="slide" data-id={id} data-ativo={ativo || undefined} aria-label={`${TIPOS_POST[p.tipo]} de ${p.autor.nome}. ${p.gancho}`} style={estiloAura(p.autor.aura)}>
      <div className="cartaz">
        <div className="palco">
          {p.poster && <img className="poster" src={p.poster} alt="" loading={perto ? 'eager' : 'lazy'} draggable={false} />}
          {perto && p.video && (
            <video ref={v} src={p.video} poster={p.poster ?? undefined} loop playsInline muted={!som} preload={ativo ? 'auto' : 'metadata'}
              onTimeUpdate={(e) => {
                pano.current?.c.mexer()
                const el = e.currentTarget
                const c = conta.current
                const passo = el.currentTime - c.antes
                if (passo > 0 && passo < 1.5) c.ms += (passo * 1000) / el.playbackRate
                if (passo < 0 || el.currentTime > el.duration * 0.92) c.completo = c.completo || c.ms > el.duration * 550 / el.playbackRate
                c.antes = el.currentTime
                if (barra.current && el.duration) { barra.current.value = String(el.currentTime / el.duration) }
              }} />
          )}
          <div className="toque-area" aria-hidden="true"
            onPointerDown={(e) => {
              const t = toque.current
              t.x = e.clientX; t.y = e.clientY; t.segurou = false
              t.segura = window.setTimeout(() => { t.segurou = true; setRapido(true) }, 380)
            }}
            onPointerMove={(e) => { if (Math.hypot(e.clientX - toque.current.x, e.clientY - toque.current.y) > 10) soltar() }}
            onPointerUp={soltar} onPointerCancel={soltar} onPointerLeave={soltar}
            onContextMenu={(e) => e.preventDefault()}
            onClick={(e) => {
              const t = toque.current
              if (t.segurou) { t.segurou = false; return }
              const r = e.currentTarget.getBoundingClientRect()
              const agora = performance.now()
              if (agora - t.quando < 280) { clearTimeout(t.espera); t.quando = agora; curtirAqui(e.clientX - r.left, e.clientY - r.top); return }
              t.quando = agora
              t.espera = window.setTimeout(() => setParado((q) => !q), 280)
            }} />
          {coracoes.map((c) => <HeartIcon key={c.id} weight="fill" className="coracao" style={{ left: c.x, top: c.y, '--giro': `${c.giro}deg` } as React.CSSProperties} />)}
          {parado && !pausado && <span className="pausa" aria-hidden="true"><PlayIcon weight="fill" /></span>}
          {rapido && <span className="veloz">2x</span>}
          {p.status !== 'pronto' && <span className="convertendo">{p.status === 'erro' ? 'Não deu para converter' : 'Convertendo o vídeo'}</span>}
        </div>
        <div className="baixo">
          <span className="selo">{p.vaga ? `${p.vaga.contrato}, ${p.vaga.modelo.toLowerCase()}` : TIPOS_POST[p.tipo]}</span>
          <div className="chao">
            <svg ref={svg} className="pano" aria-hidden="true"><path d="M0 0H3000V1200H0Z" /></svg>
            <i ref={bolinha} className="bolinha" aria-hidden="true" />
            <Pe p={p} ativo={ativo} abrir={(q) => abrir(id, q)} />
            <input ref={barra} className="andamento" type="range" min="0" max="1" step="0.001" defaultValue="0" aria-label="Posição do vídeo" tabIndex={ativo ? 0 : -1}
              onChange={(e) => { const el = v.current; if (el?.duration) { el.currentTime = Number(e.target.value) * el.duration; conta.current.antes = el.currentTime; pano.current?.c.mexer() } }} />
          </div>
          <Acoes p={p} abrir={(q) => abrir(id, q)} />
        </div>
      </div>
    </section>
  )
})
