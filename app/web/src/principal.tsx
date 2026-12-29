import { StrictMode, useEffect, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { Link, Route, Router, Switch, useLocation, type AroundNavHandler } from 'wouter'
import {
  BriefcaseIcon, ChartBarIcon, ChatCircleDotsIcon, HouseIcon, MagnifyingGlassIcon, PaperPlaneTiltIcon, PlusIcon, UserCircleIcon, type Icon,
} from '@phosphor-icons/react'
import '@fontsource-variable/archivo/wdth.css'
import './estilo/base.css'
import './estilo/menu.css'
import './estilo/pulo.css'
import './estilo/feed.css'
import './estilo/vagas.css'
import './estilo/telas.css'
import { abaFeed, abrirPorta, ABAS, carregarSessao, comConta, corEmCena, ligarEventos, useSessao } from './estado.ts'
import { estiloAura, semMovimento, useLoja } from './util.ts'
import { AURAS } from '../../shared/dominio.ts'
import { NOME } from '../../shared/marca.ts'
import { Carregando, Foto, Placa, Toques, Vazio } from './pecas/comum.tsx'
import { Marca, Pulos, Simbolo } from './pecas/Pulo.tsx'
import { Fundo } from './pecas/Fundo.tsx'
import { Categoria, Feed, Visor } from './telas/Feed.tsx'
import { Vagas } from './telas/Vagas.tsx'
import { Perfil } from './telas/Perfil.tsx'
import { Cadastro, Porta } from './telas/Entrar.tsx'
import { Editar } from './telas/Editar.tsx'
import { Criar } from './telas/Criar.tsx'
import { Recados } from './telas/Recados.tsx'
import { Candidaturas } from './telas/Candidaturas.tsx'
import { NovaVaga, Painel, Triagem } from './telas/Empresa.tsx'
import { Busca } from './telas/Busca.tsx'

function Menu() {
  const { eu } = useSessao()
  const [onde] = useLocation()
  const aba = useLoja(abaFeed)
  const meu = eu ? `/u/${eu.handle}` : ''
  const noFeed = onde === '/'
  const aqui = (p: string) => (p === '/' ? noFeed || onde.startsWith('/v/') : !!p && onde.startsWith(p))
  const novos = (eu?.avisos ?? 0) + (eu?.mensagens ?? 0)
  const semConta = (motivo: string) => (e: React.MouseEvent) => { if (!eu) { e.preventDefault(); abrirPorta(motivo) } }
  const item = (para: string, nome: string, Desenho: Icon, extra: { classe?: string; conta?: string; n?: number } = {}) => (
    <Link href={para} className={`item ${extra.classe ?? ''}`} aria-label={extra.n ? `${nome}, ${extra.n} novos` : nome} aria-current={aqui(para)} onClick={extra.conta != null ? semConta(extra.conta) : undefined}>
      <Desenho weight={aqui(para) ? 'fill' : 'regular'} /><span>{nome}</span>{!!extra.n && <b className="bolha">{extra.n}</b>}
    </Link>
  )
  return (
    <nav className="menu-app" aria-label="Principal">
      <Link href="/" className="marca" aria-label={`${NOME}, início`}><Marca /></Link>
      {item('/', 'Início', HouseIcon)}
      {noFeed && (
        <div className="sub-abas" role="group" aria-label="Tipo de feed">
          {ABAS.map(([a, nome]) => <button key={a} aria-current={aba === a} onClick={() => (a !== 'seguindo' || comConta('Entre para ver quem você segue.')) && abaFeed.mudar(a)}>{nome}</button>)}
        </div>
      )}
      {item('/busca', 'Explorar', MagnifyingGlassIcon, { classe: 'so-largo' })}
      {item('/vagas', 'Vagas', BriefcaseIcon)}
      <Link href="/criar" className="item criar" aria-label="Criar vídeo" aria-current={aqui('/criar')} onClick={semConta('Entre para mostrar o que você faz.')}><PlusIcon weight="bold" /><span>Criar vídeo</span></Link>
      {item('/recados', 'Recados', ChatCircleDotsIcon, { conta: 'Entre para ver seus recados.', n: novos })}
      {eu?.tipo === 'pessoa' && item('/candidaturas', 'Candidaturas', PaperPlaneTiltIcon, { classe: 'so-largo' })}
      {eu?.tipo === 'empresa' && item('/painel', 'Painel', ChartBarIcon, { classe: 'so-largo' })}
      <Link href={meu || '/cadastro'} className="item eu" aria-label={eu ? 'Meu perfil' : 'Entrar'} aria-current={aqui(meu)} onClick={semConta('')}>
        {eu ? <Foto p={eu} largura={26} /> : <UserCircleIcon weight="regular" />}<span>{eu ? <><b>{eu.nome}</b><small>Meu perfil</small></> : 'Entrar'}</span>
      </Link>
    </nav>
  )
}

const Simples = ({ children }: { children: ReactNode }) => <main className="tela estreita"><Placa>{children}</Placa></main>

/** Tela que só existe para quem tem conta, ou só para empresa. */
function Privada({ children, empresa }: { children: ReactNode; empresa?: boolean }) {
  const { eu, pronta } = useSessao()
  useEffect(() => { if (pronta && !eu) abrirPorta('') }, [pronta, eu])
  if (!pronta) return <Simples><Carregando /></Simples>
  if (!eu) return <Simples><Vazio titulo="Entre para continuar" acao={<button className="botao" onClick={() => abrirPorta('')}>Entrar ou criar perfil</button>} /></Simples>
  if (empresa && eu.tipo !== 'empresa') return <Simples><Vazio titulo="Só para empresas" acao={<Link href="/vagas" className="botao">Ver vagas</Link>}>Esta parte é de quem publica vagas.</Vazio></Simples>
  return <div className="conta" key={eu.id}>{children}</div>
}

// Trocar de tela com o cartão tocado crescendo até virar a tela nova, onde o navegador souber fazer isso.
// Durante a transição o navegador não aceita clique. Por isso ela é curta e não acontece
// ao trocar de vaga ou de conversa dentro da mesma tela.
const comTransicao: AroundNavHandler = (navegar, para, opcoes) => {
  const doc = document as Document & { startViewTransition?: (f: () => void) => { ready: Promise<void> } }
  const mesmaTela = location.pathname.split('/')[2] === para.split(/[/?]/)[1]
  if (!doc.startViewTransition || mesmaTela || opcoes?.replace || semMovimento() || document.querySelector('dialog[open]')) return navegar(para, opcoes)
  // Com a aba escondida a animação é cancelada; a navegação acontece do mesmo jeito.
  doc.startViewTransition(() => flushSync(() => navegar(para, opcoes))).ready.catch(() => {})
}

function App() {
  const { eu, pronta, falhou } = useSessao()
  const [onde] = useLocation()
  const cor = useLoja(corEmCena)
  useEffect(() => { carregarSessao() }, [])
  useEffect(() => (eu ? ligarEventos() : undefined), [eu?.id])
  useEffect(() => { document.querySelector('.miolo')?.scrollTo(0, 0) }, [onde])
  const daTela = cor ?? eu?.aura ?? 'amarelo'
  useEffect(() => { document.querySelector('meta[name=theme-color]')?.setAttribute('content', AURAS[daTela]) }, [daTela])
  // Em tela de um assunto só, a barra sai da frente no celular.
  const semBarra = /^\/(vagas|recados|triagem)\/./.test(onde) || onde === '/nova-vaga' || onde === '/editar' || onde === '/cadastro'
  const noFeed = onde === '/' || /^\/(v|categoria)\//.test(onde)
  return (
    <div className={`app ${semBarra ? 'sem-barra' : ''} ${noFeed ? 'no-feed' : ''}`} style={estiloAura(daTela)}>
      <Fundo />
      <Menu />
      <div className="miolo">
        {!pronta ? <div className="abertura"><Simbolo /></div> : falhou ? <Simples><Vazio titulo={`O ${NOME} não respondeu`} acao={<button className="botao" onClick={() => location.reload()}>Tentar de novo</button>}>Confira se o servidor está ligado.</Vazio></Simples> : (
          <Switch>
            <Route path="/" component={Feed} />
            <Route path="/v/:id" component={Visor} />
            <Route path="/categoria/:tipo" component={Categoria} />
            <Route path="/vagas/:id?" component={Vagas} />
            <Route path="/busca" component={Busca} />
            <Route path="/u/:handle" component={Perfil} />
            <Route path="/cadastro" component={Cadastro} />
            <Route path="/criar"><Privada><Criar /></Privada></Route>
            <Route path="/editar"><Privada><Editar /></Privada></Route>
            <Route path="/recados/:id?"><Privada><Recados /></Privada></Route>
            <Route path="/candidaturas"><Privada><Candidaturas /></Privada></Route>
            <Route path="/painel"><Privada empresa><Painel /></Privada></Route>
            <Route path="/nova-vaga"><Privada empresa><NovaVaga /></Privada></Route>
            <Route path="/triagem/:id"><Privada empresa><Triagem /></Privada></Route>
            <Route><Simples><Vazio titulo="Página não encontrada" acao={<Link href="/" className="botao">Voltar ao feed</Link>}>O endereço está errado ou a página saiu do ar.</Vazio></Simples></Route>
          </Switch>
        )}
      </div>
      <Porta />
      <Pulos />
      <Toques />
    </div>
  )
}

createRoot(document.getElementById('raiz')!).render(<StrictMode><Router base="/app" aroundNav={comTransicao}><App /></Router></StrictMode>)
