import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useParams, useSearch } from 'wouter'
import { CaretLeftIcon, MagnifyingGlassIcon } from '@phosphor-icons/react'
import { CATEGORIAS, type PostDTO, type TipoPost } from '../../../shared/dominio.ts'
import { pedir } from '../api.ts'
import { abaFeed, ABAS, comConta, feeds, guardarPosts, porta, posts, useEu, type Corrente as QualCorrente } from '../estado.ts'
import { useBusca, useLoja, useTitulo } from '../util.ts'
import { Falhou, Vazio } from '../pecas/comum.tsx'
import { Simbolo } from '../pecas/Pulo.tsx'
import { Rolo, type Item } from '../pecas/Rolo.tsx'

let lote = 0

const Fantasma = () => <div className="slide fantasma" role="status" aria-label="Carregando vídeos"><div className="cartaz"><div className="palco"><Simbolo /></div></div></div>

function Abas() {
  const aba = useLoja(abaFeed)
  return (
    <nav className="abas-feed" aria-label="Tipo de feed">
      {ABAS.map(([a, nome]) => <button key={a} aria-current={aba === a} onClick={() => (a !== 'seguindo' || comConta('Entre para ver quem você segue.')) && abaFeed.mudar(a)}>{nome}</button>)}
    </nav>
  )
}

export function Feed() {
  useTitulo('')
  const eu = useEu()
  const entrada = useLoja(porta)
  const aba = useLoja(abaFeed)
  return (
    <main className="tela-feed">
      <Abas />
      <Link href="/busca" className="icone lupa" aria-label="Buscar"><MagnifyingGlassIcon weight="bold" /></Link>
      <Corrente key={`${aba}-${eu?.id ?? 0}`} aba={aba} pausado={entrada.aberta} />
    </main>
  )
}

/** Uma das seis categorias de Explorar, rolando só ela. */
export function Categoria() {
  const tipo = useParams().tipo as TipoPost
  const eu = useEu()
  const entrada = useLoja(porta)
  const [, ir] = useLocation()
  const nome = CATEGORIAS[tipo]?.nome
  useTitulo(nome ?? 'Explorar')
  return (
    <main className="tela-feed visor">
      <button className="icone voltar" onClick={() => (history.length > 1 ? history.back() : ir('/busca'))} aria-label="Voltar"><CaretLeftIcon weight="bold" /></button>
      <h1 className="visor-nome">{nome}</h1>
      {nome ? <Corrente key={`${tipo}-${eu?.id ?? 0}`} aba={`tipo-${tipo}`} pausado={entrada.aberta} /> : <div className="feed-parado"><Vazio titulo="Essa categoria não existe" acao={<Link href="/busca" className="botao">Ver categorias</Link>} /></div>}
    </main>
  )
}

function Corrente({ aba, pausado }: { aba: QualCorrente; pausado: boolean }) {
  const guardado = feeds[aba]
  const [itens, setItens] = useState<Item[]>(guardado?.itens ?? [])
  const [erro, setErro] = useState<Error | null>(null)
  const [vazio, setVazio] = useState(false)
  const ocupado = useRef(false)
  const lista = useRef(itens)
  lista.current = itens

  const buscar = useCallback(async () => {
    if (ocupado.current) return
    ocupado.current = true
    try {
      const vistos = [...new Set(lista.current.map((i) => i.id))].slice(-120)
      const ultimo = lista.current.at(-1)
      const autor = ultimo ? posts.ler().get(ultimo.id)?.autor.id ?? 0 : 0
      const r = await pedir<{ posts: PostDTO[]; deuAVolta: boolean }>('GET', `/feed?${aba.startsWith('tipo-') ? `tipo=${aba.slice(5)}` : `aba=${aba}`}&excluir=${vistos.join(',')}&ultimoAutor=${autor}`)
      guardarPosts(r.posts)
      const n = ++lote
      // Em "Seguindo" e "Vagas" o fim é o fim; só o "Pra você" recomeça.
      const novos = r.deuAVolta && aba !== 'voce' && lista.current.length ? [] : r.posts.map((p) => ({ chave: `${n}-${p.id}`, id: p.id }))
      if (!novos.length && !lista.current.length) setVazio(true)
      setItens((l) => [...l, ...novos])
      setErro(null)
    } catch (e) { setErro(e as Error) }
    ocupado.current = false
  }, [aba])
  useEffect(() => { if (!lista.current.length) buscar() }, [buscar])
  useEffect(() => { if (itens.length) feeds[aba] = { itens, indice: feeds[aba]?.indice ?? 0 } }, [aba, itens])

  if (!itens.length) return (
    <div className="feed-parado">
      {erro ? <Falhou erro={erro} tentar={buscar} />
        : !vazio ? <Fantasma />
        : aba === 'seguindo' ? <Vazio titulo="Ninguém por aqui ainda" acao={<button className="botao" onClick={() => abaFeed.mudar('voce')}>Ver vídeos</button>}>Siga pessoas e empresas para juntar os vídeos delas nesta aba.</Vazio>
        : <Vazio titulo="Nenhum vídeo no ar" acao={<Link href="/criar" className="botao">Gravar o primeiro</Link>}>Mostre o que você faz e comece o feed.</Vazio>}
    </div>
  )
  return (
    <Rolo itens={itens} inicio={guardado?.indice ?? 0} pausado={pausado} aoChegarPerto={buscar}
      aoMudar={(i) => { if (feeds[aba]) feeds[aba]!.indice = i }}
      aoRemover={(f) => setItens((l) => l.filter((i) => !f(i.id)))} />
  )
}

/** Um vídeo aberto por link ou pela grade do perfil. Com ?de=handle, segue rolando os vídeos daquela pessoa. */
export function Visor() {
  const id = Number(useParams().id)
  const busca = new URLSearchParams(useSearch())
  const de = busca.get('de')
  const guardados = busca.has('guardados')
  const [, ir] = useLocation()
  const [fora, setFora] = useState<number[]>([])
  const { dados, erro, recarregar } = useBusca(async () => {
    const lista = guardados ? await pedir<PostDTO[]>('GET', '/salvos') : de ? await pedir<PostDTO[]>('GET', `/perfis/${de}/posts`) : []
    const todos = lista.some((p) => p.id === id) ? lista : [await pedir<PostDTO>('GET', `/posts/${id}`)]
    guardarPosts(todos)
    return todos.map((p) => ({ chave: String(p.id), id: p.id }))
  }, [id, de, guardados])
  useTitulo('Vídeo')
  const itens = (dados ?? []).filter((i) => !fora.includes(i.id))
  const voltar = () => (history.length > 1 ? history.back() : ir('/'))
  return (
    <main className="tela-feed visor">
      <button className="icone voltar" onClick={voltar} aria-label="Voltar"><CaretLeftIcon weight="bold" /></button>
      {erro ? <div className="feed-parado"><Falhou erro={erro} tentar={recarregar} /></div>
        : !dados ? <div className="feed-parado"><Fantasma /></div>
        : !itens.length ? <div className="feed-parado"><Vazio titulo="Esse vídeo saiu daqui" acao={<Link href="/" className="botao">Ir para o feed</Link>} /></div>
        : <Rolo itens={itens} inicio={Math.max(0, itens.findIndex((i) => i.id === id))} aoRemover={(f) => { const saem = itens.filter((i) => f(i.id)).map((i) => i.id); setFora((l) => [...l, ...saem]); if (saem.length === itens.length) voltar() }} />}
    </main>
  )
}
