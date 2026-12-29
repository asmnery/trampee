import { useCallback } from 'react'
import { Link } from 'wouter'
import { CheckIcon, PlusIcon } from '@phosphor-icons/react'
import type { PerfilDTO, PostDTO } from '../../../shared/dominio.ts'
import { pedir } from '../api.ts'
import { comConta, reclamar, useEu } from '../estado.ts'
import { estiloAura, useBusca } from '../util.ts'
import { BotaoSeguir, Foto } from './comum.tsx'

/** As habilidades da pessoa. Quem já viu trabalhando toca para confirmar. */
export function Habilidades({ p, mudar, max }: { p: PerfilDTO; mudar: (f: (p: PerfilDTO) => PerfilDTO) => void; max?: number }) {
  async function confirmar(nome: string, ja: boolean) {
    if (!comConta('Entre para confirmar habilidades.')) return
    const por = (v: boolean) => mudar((q) => ({ ...q, habilidades: q.habilidades.map((h) => (h.nome === nome ? { ...h, euConfirmei: v, confirmacoes: h.confirmacoes + (v ? 1 : -1) } : h)) }))
    por(!ja)
    try { await pedir(ja ? 'DELETE' : 'PUT', `/perfis/${p.handle}/habilidades/${encodeURIComponent(nome)}`) } catch (e) { por(ja); reclamar(e) }
  }
  return (
    <ul className="habilidades">{p.habilidades.slice(0, max).map((h) => (
      <li key={h.nome}>{p.souEu
        ? <span className="habilidade">{h.nome}{h.confirmacoes > 0 && <small>{h.confirmacoes}</small>}</span>
        : <button className="habilidade" aria-pressed={h.euConfirmei} title={h.euConfirmei ? 'Você confirmou' : 'Confirmar que manda bem'} onClick={() => confirmar(h.nome, h.euConfirmei)}>{h.euConfirmei ? <CheckIcon weight="bold" /> : <PlusIcon weight="bold" />}{h.nome}{h.confirmacoes > 0 && <small>{h.confirmacoes}</small>}</button>}
      </li>))}</ul>
  )
}

/** Quem está em cena, ao lado do vídeo: a pessoa, o que ela disse e no que manda bem. */
export function SobrePost({ p }: { p: PostDTO }) {
  const eu = useEu()
  const { dados, mudar } = useBusca(() => pedir<PerfilDTO>('GET', `/perfis/${p.autor.handle}`), [p.autor.handle, eu?.id])
  const troca = useCallback((f: (q: PerfilDTO) => PerfilDTO) => mudar(f), [mudar])
  return (
    <header className="lado-topo" style={estiloAura(p.autor.aura)}>
      <div className="lado-quem">
        <Link href={`/u/${p.autor.handle}`} className="pessoa-link"><Foto p={p.autor} largura={72} /><span><b>{p.autor.nome}</b><small>{p.autor.cargo}</small><small>{p.autor.cidade}, {p.autor.uf}</small></span></Link>
        {p.autor.id !== eu?.id && <BotaoSeguir p={p.autor} />}
      </div>
      <p>{p.legenda}</p>
      {p.tags.length > 0 && <p className="tags">{p.tags.map((t) => <Link key={t} href={`/busca?q=${encodeURIComponent(t)}`} className="tag">{t}</Link>)}</p>}
      {!!dados?.habilidades.length && <div className="lado-manda"><h3>Manda bem em</h3><Habilidades p={dados} mudar={troca} max={4} /></div>}
      {p.motivo && <small className="calado">Apareceu porque: {p.motivo.charAt(0).toLowerCase() + p.motivo.slice(1)}</small>}
    </header>
  )
}

export function VejaTambem({ id }: { id: number }) {
  const { dados } = useBusca(() => pedir<PostDTO[]>('GET', `/posts/${id}/parecidos`), [id])
  if (!dados?.length) return null
  return (
    <section className="veja">
      <h3>Veja também</h3>
      <div>{dados.map((q) => (
        <Link key={q.id} href={`/v/${q.id}`} style={estiloAura(q.autor.aura)} aria-label={`${q.gancho}, de ${q.autor.nome}`}>
          {q.poster && <img src={q.poster} alt="" loading="lazy" />}<b>{q.autor.nome.split(' ')[0]}</b><small>{q.vaga ? 'Vaga' : q.autor.cargo}</small>
        </Link>))}</div>
    </section>
  )
}
