import { useDeferredValue, useEffect, useState } from 'react'
import { Link, useLocation, useSearch } from 'wouter'
import { MagnifyingGlassIcon } from '@phosphor-icons/react'
import { AREAS, CATEGORIAS, type PerfilMini, type PostDTO, type TipoPost } from '../../../shared/dominio.ts'
import { pedir } from '../api.ts'
import { estiloAura, plural, useBusca, useTitulo } from '../util.ts'
import { CARA_DA_AREA, CARA_DO_TIPO } from '../pecas/areas.tsx'
import { BotaoSeguir, Carregando, Falhou, Foto, Placa, Vazio } from '../pecas/comum.tsx'
import { useEu } from '../estado.ts'
import { GradeVideos } from './Perfil.tsx'

interface Achados { perfis: PerfilMini[]; posts: PostDTO[]; categorias?: Record<TipoPost, { total: number; poster: string | null }> }

export function Busca() {
  useTitulo('Explorar')
  const eu = useEu()
  const [, ir] = useLocation()
  const daUrl = new URLSearchParams(useSearch()).get('q') ?? ''
  const [q, setQ] = useState(daUrl)
  const termo = useDeferredValue(q.trim())
  useEffect(() => { if (daUrl !== termo) ir(`/busca${termo ? `?q=${encodeURIComponent(termo)}` : ''}`, { replace: true }) }, [termo]) // eslint-disable-line react-hooks/exhaustive-deps
  const { dados, erro, recarregar } = useBusca(() => pedir<Achados>('GET', `/busca?q=${encodeURIComponent(termo)}`), [termo.length > 1 ? termo : '', eu?.id])
  const procurando = termo.length > 1
  return (
    <main className="tela tela-busca">
      <header className="cabeca"><h1>Explorar</h1></header>
      <label className="busca" data-chao="26"><MagnifyingGlassIcon weight="bold" /><input autoFocus={matchMedia('(pointer: fine)').matches} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Pessoa, empresa ou habilidade" aria-label="Buscar" /></label>
      <Placa>
        {!procurando && <section><h2 className="so-leitor">Categorias</h2><div className="categorias">{(Object.keys(CATEGORIAS) as TipoPost[]).map((t) => {
          const [Desenho, cor] = CARA_DO_TIPO[t]
          const c = dados?.categorias?.[t]
          return <Link key={t} href={`/categoria/${t}`} style={estiloAura(cor)}>{c?.poster && <img src={c.poster} alt="" loading="lazy" />}<Desenho weight="fill" /><b>{CATEGORIAS[t].nome}</b><small>{c ? plural(c.total, 'vídeo', 'vídeos') : CATEGORIAS[t].resumo}</small></Link>
        })}</div></section>}
        {!procurando && <section><h2>Por área</h2><div className="areas">{AREAS.filter((a) => a !== 'Outra').map((a) => {
          const [Desenho, cor] = CARA_DA_AREA[a]
          return <button key={a} style={estiloAura(cor)} onClick={() => setQ(a)}><b>{a}</b><Desenho weight="fill" /></button>
        })}</div></section>}
        {erro ? <Falhou erro={erro} tentar={recarregar} /> : !dados ? <Carregando />
          : !dados.perfis.length && !dados.posts.length ? procurando && <Vazio titulo={`Nada com “${termo}”`}>Tente o nome da profissão ou de uma ferramenta.</Vazio>
          : <>{dados.perfis.length > 0 && <section><h2>{procurando ? 'Perfis' : 'Para conhecer'}</h2><div className="quadro-pessoas">{dados.perfis.map((p) => <CartaoPessoa key={p.id} p={p} />)}</div></section>}
              {dados.posts.length > 0 && <section><h2>Vídeos</h2><GradeVideos posts={dados.posts} sufixo="" /></section>}</>}
      </Placa>
    </main>
  )
}

/** Uma pessoa ou empresa em cartão: foto, nome e o que faz. */
export function CartaoPessoa({ p }: { p: PerfilMini }) {
  const eu = useEu()
  return (
    <article className="cartao-pessoa" style={estiloAura(p.aura)}>
      <Link href={`/u/${p.handle}`}>
        <Foto p={p} largura={92} />
        <b>{p.nome}</b><small>{p.cargo}</small>
      </Link>
      {p.id !== eu?.id && <BotaoSeguir p={p} className="pequeno largo" />}
    </article>
  )
}
