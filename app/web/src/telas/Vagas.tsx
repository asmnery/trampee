import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useParams } from 'wouter'
import { CaretLeftIcon, MagnifyingGlassIcon, PlayIcon, SlidersHorizontalIcon } from '@phosphor-icons/react'
import { AREAS, CONTRATOS, MODELOS, ordenarVagas, UFS, type OrdemVagas, type VagaDTO } from '../../../shared/dominio.ts'
import { pedir } from '../api.ts'
import { usarCor, useEu } from '../estado.ts'
import { estiloAura, plural, useBusca, useLargo, useTitulo } from '../util.ts'
import { Campo, Carregando, Escolha, Falhou, Folha, Placa, Vazio } from '../pecas/comum.tsx'
import { CartaoVaga, DetalheVaga } from '../pecas/Vaga.tsx'

const LIMPO = { area: '', contrato: '', modelo: '', uf: '', min: '' }
let memoria: { q: string; f: typeof LIMPO; ordem: OrdemVagas } = { q: '', f: LIMPO, ordem: 'padrao' }

// O que a lista já trouxe serve de primeira versão do detalhe: a tela abre cheia, sem piscar.
const conhecidas = new Map<number, VagaDTO>()

export function Vagas() {
  const { id } = useParams()
  const largo = useLargo()
  const eu = useEu()
  const [, ir] = useLocation()
  const [q, setQ] = useState(memoria.q)
  const [f, setF] = useState(memoria.f)
  const [ordem, setOrdem] = useState(memoria.ordem)
  const [filtros, setFiltros] = useState(false)
  const termo = useDeferredValue(q)
  useEffect(() => { memoria = { q, f, ordem } }, [q, f, ordem])
  const parametros = new URLSearchParams({ q: termo, ...f }).toString()
  const { dados: achadas, erro, recarregar } = useBusca(async () => {
    const lista = await pedir<VagaDTO[]>('GET', `/vagas?${parametros}`)
    lista.forEach((v) => conhecidas.set(v.id, v))
    return lista
  }, [parametros, eu?.id])
  const dados = useMemo(() => achadas && ordenarVagas(achadas, ordem), [achadas, ordem])
  const ligados = Object.values(f).filter(Boolean).length
  const escolhida = id ? Number(id) : largo ? dados?.[0]?.id : undefined
  useTitulo('Vagas')

  if (id && !largo) return <VagaSozinha id={Number(id)} />
  // Atalhos que resolvem quase toda busca com um toque. O resto mora em Filtros.
  const alterna = (campo: 'contrato' | 'modelo' | 'uf' | 'area', valor: string) => setF({ ...f, [campo]: f[campo] === valor ? '' : valor })
  const atalhos: ['contrato' | 'modelo' | 'uf' | 'area', string, string][] = [
    ...(eu?.tipo === 'pessoa' ? [['area', eu.area, 'Minha área'], ['uf', eu.uf, `Perto (${eu.uf})`]] as ['area' | 'uf', string, string][] : []),
    ['modelo', 'Remoto', 'Remoto'], ['contrato', 'Estágio', 'Estágio'], ['contrato', 'CLT', 'CLT'], ['contrato', 'Jovem Aprendiz', 'Jovem Aprendiz'], ['contrato', 'PJ', 'PJ'],
  ]
  const corDaTela = dados?.find((v) => v.id === escolhida)?.empresa.aura ?? (escolhida ? conhecidas.get(escolhida)?.empresa.aura : undefined)
  usarCor(largo ? corDaTela : null)
  return (
    <main className="tela duas-colunas tela-vagas" style={largo && corDaTela ? estiloAura(corDaTela) : undefined}>
      <section className="coluna-lista">
        <header className="cabeca"><h1>Vagas</h1>
          {eu?.tipo === 'pessoa' && <Link href="/candidaturas" className="botao vidro pequeno">Candidaturas</Link>}
          {eu?.tipo === 'empresa' && <Link href="/painel" className="botao vidro pequeno">Painel</Link>}
        </header>
        <div className="busca-linha">
          <label className="busca"><MagnifyingGlassIcon weight="bold" /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cargo ou cidade" aria-label="Buscar vagas" /></label>
          <button className="botao vidro filtros" onClick={() => setFiltros(true)} aria-label={ligados ? `Filtros, ${ligados} ligados` : 'Filtros'}><SlidersHorizontalIcon weight="bold" />{ligados > 0 && <b className="bolha">{ligados}</b>}</button>
        </div>
        <div className="atalhos" data-chao="0" role="group" aria-label="Filtros rápidos">
          {atalhos.map(([campo, valor, nome]) => <button key={nome} aria-pressed={f[campo] === valor} onClick={() => alterna(campo, valor)}>{nome}</button>)}
        </div>
        <Placa className="lista">
          {erro ? <Falhou erro={erro} tentar={recarregar} /> : !dados ? <Carregando cartoes /> : !dados.length
            ? <Vazio titulo="Nenhuma vaga assim agora" acao={<button className="botao" onClick={() => { setQ(''); setF(LIMPO) }}>Limpar busca e filtros</button>}>Tente outra palavra ou um salário mínimo menor.</Vazio>
            : <><div className="contagem"><p><b>{plural(dados.length, 'vaga', 'vagas')}</b> com salário</p>
                  <select value={ordem} onChange={(e) => setOrdem(e.target.value as OrdemVagas)} aria-label="Ordenar vagas">
                    <option value="padrao">{eu?.tipo === 'pessoa' ? 'Para você' : 'Mais novas'}</option><option value="salario">Maior salário</option><option value="resposta">Resposta mais rápida</option>
                  </select></div>
                <div className="lista-vagas">{dados.map((v) => <CartaoVaga key={v.id} v={v} marcada={largo && v.id === escolhida} />)}</div></>}
        </Placa>
      </section>
      {largo && <aside className="coluna-detalhe">{escolhida ? <CarregaVaga key={escolhida} id={escolhida} aoCandidatar={() => recarregar(true)} /> : null}</aside>}

      <Folha aberta={filtros} aoFechar={() => setFiltros(false)} titulo="Filtros"
        rodape={<><button className="botao vidro" onClick={() => setF(LIMPO)} disabled={!ligados}>Limpar</button><button className="botao" onClick={() => { setFiltros(false); if (id) ir('/vagas') }}>{dados ? `Ver ${plural(dados.length, 'vaga', 'vagas')}` : 'Ver vagas'}</button></>}>
        <div className="formulario">
          <Campo rotulo="Área"><select value={f.area} onChange={(e) => setF({ ...f, area: e.target.value })}><option value="">Todas</option>{AREAS.map((a) => <option key={a}>{a}</option>)}</select></Campo>
          <Campo rotulo="Estado" dica="Vagas remotas aparecem em qualquer estado."><select value={f.uf} onChange={(e) => setF({ ...f, uf: e.target.value })}><option value="">Todos</option>{UFS.map((a) => <option key={a}>{a}</option>)}</select></Campo>
          <Campo rotulo="Quero ganhar pelo menos, por mês"><input inputMode="numeric" value={f.min} onChange={(e) => setF({ ...f, min: e.target.value.replace(/\D/g, '').slice(0, 6) })} placeholder="R$ 3000" /></Campo>
          <Escolha rotulo="Contrato" valor={f.contrato} aoMudar={(contrato) => setF({ ...f, contrato })} opcoes={[['', 'Todos'], ...CONTRATOS.map((c) => [c, c] as const)] as [string, string][]} />
          <Escolha rotulo="Onde" valor={f.modelo} aoMudar={(modelo) => setF({ ...f, modelo })} opcoes={[['', 'Todos'], ...MODELOS.map((c) => [c, c] as const)] as [string, string][]} />
        </div>
      </Folha>
    </main>
  )
}

function CarregaVaga({ id, aoCandidatar, aoAbrir }: { id: number; aoCandidatar?: () => void; aoAbrir?: (v: VagaDTO) => void }) {
  const eu = useEu()
  const { dados, erro, recarregar } = useBusca(() => pedir<VagaDTO>('GET', `/vagas/${id}`), [id, eu?.id], conhecidas.get(id) ?? null)
  useEffect(() => { if (dados) aoAbrir?.(dados) }, [dados]) // eslint-disable-line react-hooks/exhaustive-deps
  if (erro) return <Placa><Falhou erro={erro} tentar={recarregar} /></Placa>
  if (!dados) return <Placa><Carregando linhas={7} /></Placa>
  return (
    <DetalheVaga vaga={dados} aoCandidatar={aoCandidatar}>
      {dados.postId && (
        <Link href={`/v/${dados.postId}`} className="vaga-video" aria-label="Ver o vídeo da vaga">
          <span className="vaga-video-cartao">
            <video src={dados.video ?? undefined} poster={dados.poster ?? undefined} muted loop autoPlay playsInline />
            <b><PlayIcon weight="fill" />Ver vídeo</b>
          </span>
        </Link>
      )}
    </DetalheVaga>
  )
}
function VagaSozinha({ id }: { id: number }) {
  const [, ir] = useLocation()
  const [cor, setCor] = useState(conhecidas.get(id)?.empresa.aura)
  usarCor(cor)
  return (
    <main className="tela vaga-sozinha" style={cor && estiloAura(cor)}>
      <button className="icone voltar-campo" onClick={() => (history.length > 1 ? history.back() : ir('/vagas'))} aria-label="Voltar para as vagas"><CaretLeftIcon weight="bold" /></button>
      <CarregaVaga id={id} aoAbrir={(v) => setCor(v.empresa.aura)} />
    </main>
  )
}
