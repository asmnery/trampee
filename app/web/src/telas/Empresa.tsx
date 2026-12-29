import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useParams } from 'wouter'
import { CaretLeftIcon, CheckCircleIcon, ClockIcon, PlusIcon, VideoCameraIcon } from '@phosphor-icons/react'
import {
  AREAS, CONTRATOS, MODELOS, MOTIVOS_RECUSA, PERIODOS, STATUS_CANDIDATURA, UFS,
  type Area, type CandidatoDTO, type Contrato, type Modelo, type Periodo, type VagaDTO,
} from '../../../shared/dominio.ts'
import { pedir } from '../api.ts'
import { dizer, escutar, reclamar, useEu } from '../estado.ts'
import { contar, estiloAura, faltam, plural, useBusca, useTitulo } from '../util.ts'
import { Campo, Carregando, Escolha, Etiquetas, Falhou, Folha, Foto, Placa, Vazio } from '../pecas/comum.tsx'
import { Salario } from '../pecas/Vaga.tsx'
import { Experiencias } from './Perfil.tsx'
import { SUGESTOES } from './Entrar.tsx'

interface PainelDTO {
  taxaResposta: number | null; viewsSemana: number; candidatosSemana: number
  vagas: { vaga: VagaDTO; aguardando: number; novos: number; conversando: number; contratados: number; proximoPrazo: number | null }[]
}

export function Painel() {
  useTitulo('Painel da empresa')
  const { dados, erro, recarregar } = useBusca(() => pedir<PainelDTO>('GET', '/painel'), [])
  useEffect(() => escutar('aviso', (a) => a.tipo === 'candidatura' && recarregar(true)), [recarregar])
  async function abrirFechar(v: VagaDTO) {
    try { await pedir('PATCH', `/vagas/${v.id}`, { aberta: !v.aberta }); dizer(v.aberta ? 'Vaga encerrada. Ela saiu do feed.' : 'Vaga reaberta'); recarregar(true) } catch (e) { reclamar(e) }
  }
  if (erro) return <main className="tela estreita"><Placa><Falhou erro={erro} tentar={recarregar} /></Placa></main>
  if (!dados) return <main className="tela estreita"><Placa><Carregando linhas={7} /></Placa></main>
  const t = dados.taxaResposta
  return (
    <main className="tela painel">
      <header className="cabeca"><h1>Painel</h1><Link href="/nova-vaga" className="botao"><PlusIcon weight="bold" />Criar vaga</Link></header>
      <dl className="medidas">
        <div className={t == null ? 'nada' : t >= 80 ? 'boa' : t >= 60 ? 'media' : 'ruim'}><dt>Respostas no prazo</dt><dd>{t == null ? 'Nenhuma ainda' : `${t}%`}</dd><small>{t == null ? 'Aparece depois da primeira resposta' : 'Todo candidato vê este número'}</small></div>
        <div><dt>Candidatos em 7 dias</dt><dd>{contar(dados.candidatosSemana)}</dd></div>
        <div><dt>Vídeos vistos em 7 dias</dt><dd>{contar(dados.viewsSemana)}</dd></div>
      </dl>
      <Placa>
      {!dados.vagas.length ? <Vazio titulo="Nenhuma vaga ainda" acao={<Link href="/nova-vaga" className="botao">Criar a primeira</Link>}>Leva uns três minutos. Depois é só gravar um vídeo para ela entrar no feed.</Vazio>
        : <><h2>Suas vagas</h2><div className="vagas-painel">{dados.vagas.map(({ vaga: v, aguardando, novos, conversando, contratados, proximoPrazo }) => (
            <article key={v.id} className={v.aberta ? '' : 'encerrada'}>
              <span className="vp-video">{v.poster ? <img src={v.poster} alt="" /> : v.aberta ? <Link href={`/criar?vaga=${v.id}`}><VideoCameraIcon weight="fill" />Gravar vídeo</Link> : null}</span>
              <div className="vp-dados"><h3>{v.titulo}</h3><Salario v={v} /><p>{v.modelo === 'Remoto' ? 'Remoto' : v.cidade}, {v.contrato}{!v.aberta && '. Encerrada'}</p>
                {proximoPrazo && <p className={`prazo ${proximoPrazo - Date.now() < 86_400_000 ? 'ruim' : ''}`}><ClockIcon weight="bold" />{proximoPrazo < Date.now() ? 'Tem gente esperando além do prazo' : `Próxima resposta vence em ${faltam(proximoPrazo)}`}</p>}</div>
              <p className="contas"><span className={aguardando ? 'tem' : ''}><b>{aguardando}</b>esperando{novos > 0 && <i className="bolha">{novos} {novos === 1 ? 'novo' : 'novos'}</i>}</span><span className={conversando ? 'tem' : ''}><b>{conversando}</b>conversando</span><span className={contratados ? 'tem' : ''}><b>{contratados}</b>{contratados === 1 ? 'contratação' : 'contratações'}</span></p>
              <div className="botoes">
                <Link href={`/triagem/${v.id}`} className={`botao ${aguardando ? '' : 'vidro'}`}>{aguardando ? 'Ver candidatos' : 'Abrir triagem'}</Link>
                <button className="texto-link" onClick={() => abrirFechar(v)}>{v.aberta ? 'Encerrar' : 'Reabrir'}</button>
              </div>
            </article>))}</div></>}
      </Placa>
    </main>
  )
}

export function NovaVaga() {
  const eu = useEu()!
  useTitulo('Criar vaga')
  const [, ir] = useLocation()
  const [indo, setIndo] = useState(false)
  const [d, setD] = useState({
    titulo: '', area: eu.area as Area, cidade: eu.cidade, uf: eu.uf, modelo: 'Presencial' as Modelo, contrato: 'CLT' as Contrato, salarioMin: '', salarioMax: '', periodo: 'mes' as Periodo,
    descricao: '', requisitos: '', beneficios: '', habilidades: [] as string[], prazoResposta: 5, vagas: '1',
  })
  const por = (x: Partial<typeof d>) => setD((a) => ({ ...a, ...x }))
  const min = Number(d.salarioMin) || 0
  const max = Number(d.salarioMax) || min
  async function criar(e: React.FormEvent) {
    e.preventDefault()
    setIndo(true)
    const linhas = (s: string) => s.split('\n').map((l) => l.trim()).filter(Boolean)
    try {
      const v = await pedir<VagaDTO>('POST', '/vagas', { ...d, salarioMin: min, salarioMax: max, vagas: Number(d.vagas) || 1, requisitos: linhas(d.requisitos), beneficios: linhas(d.beneficios) })
      dizer('Vaga criada. Grave um vídeo para ela aparecer no feed.')
      ir(`/criar?vaga=${v.id}`)
    } catch (er) { reclamar(er); setIndo(false) }
  }
  const numero = (s: string) => s.replace(/\D/g, '').slice(0, 6)
  return (
    <main className="tela nova-vaga">
      <header className="cabeca"><Link href="/painel" className="icone" aria-label="Voltar ao painel"><CaretLeftIcon weight="bold" /></Link><h1>Criar vaga</h1></header>
      <Placa><form className="formulario" onSubmit={criar}>
        <Campo rotulo="Cargo"><input required minLength={3} maxLength={70} value={d.titulo} onChange={(e) => por({ titulo: e.target.value })} placeholder="Confeiteiro(a) de vitrine" /></Campo>
        <div className="lado-a-lado tres">
          <Campo rotulo="Salário de"><input required inputMode="numeric" value={d.salarioMin} onChange={(e) => por({ salarioMin: numero(e.target.value) })} placeholder="2600" /></Campo>
          <Campo rotulo="até" opcional><input inputMode="numeric" value={d.salarioMax} onChange={(e) => por({ salarioMax: numero(e.target.value) })} placeholder="3300" /></Campo>
          <Campo rotulo="Pago"><select value={d.periodo} onChange={(e) => por({ periodo: e.target.value as Periodo })}>{Object.entries(PERIODOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Campo>
        </div>
        <p className="motivo">Aqui não existe “salário a combinar”. Toda vaga mostra quanto paga.</p>
        <Escolha rotulo="Contrato" valor={d.contrato} aoMudar={(contrato) => por({ contrato })} opcoes={CONTRATOS.map((c) => [c, c] as const)} />
        <Escolha rotulo="Onde" valor={d.modelo} aoMudar={(modelo) => por({ modelo })} opcoes={MODELOS.map((c) => [c, c] as const)} />
        <div className="lado-a-lado">
          <Campo rotulo="Cidade"><input required value={d.cidade} onChange={(e) => por({ cidade: e.target.value })} /></Campo>
          <Campo rotulo="Estado"><select value={d.uf} onChange={(e) => por({ uf: e.target.value })}>{UFS.map((u) => <option key={u}>{u}</option>)}</select></Campo>
        </div>
        <div className="lado-a-lado">
          <Campo rotulo="Área"><select value={d.area} onChange={(e) => por({ area: e.target.value as Area })}>{AREAS.map((a) => <option key={a}>{a}</option>)}</select></Campo>
          <Campo rotulo="Vagas"><input inputMode="numeric" value={d.vagas} onChange={(e) => por({ vagas: numero(e.target.value).slice(0, 3) })} /></Campo>
        </div>
        <Campo rotulo="Como é o trabalho" dica="Horário, equipe e o que é difícil. Quem lê isso se candidata melhor."><textarea required rows={5} minLength={30} maxLength={2000} value={d.descricao} onChange={(e) => por({ descricao: e.target.value })} /></Campo>
        <Campo rotulo="O que precisa" opcional dica="Um por linha."><textarea rows={3} value={d.requisitos} onChange={(e) => por({ requisitos: e.target.value })} /></Campo>
        <Campo rotulo="O que oferece além do salário" opcional dica="Um por linha."><textarea rows={3} value={d.beneficios} onChange={(e) => por({ beneficios: e.target.value })} /></Campo>
        <Etiquetas rotulo="Habilidades" valor={d.habilidades} aoMudar={(habilidades) => por({ habilidades })} max={8} sugestoes={SUGESTOES[d.area]} dica="Mostram a vaga para quem tem isso no perfil." />
        <Campo rotulo={`Prometo responder em até ${plural(d.prazoResposta, 'dia', 'dias')}`} dica="Vale para sim e para não. Passar do prazo baixa a taxa que todo candidato vê."><input type="range" min={1} max={15} value={d.prazoResposta} onChange={(e) => por({ prazoResposta: Number(e.target.value) })} /></Campo>
        <div className="botoes"><button className="botao grande" disabled={indo}>{indo ? 'Criando' : 'Criar vaga'}</button></div>
      </form></Placa>
      <aside className="previa-vaga" aria-label="Como a vaga aparece">
        <p>Vai aparecer assim</p>
        <div className="cartao-vaga"><span className="cv-empresa"><Foto p={eu} largura={28} /><b>{eu.nome}</b></span>
          <Salario v={{ salarioMin: min, salarioMax: Math.max(min, max), periodo: d.periodo }} /><span className="cv-titulo">{d.titulo || 'Cargo'}</span>
          <span className="cv-onde">{d.modelo === 'Remoto' ? 'Remoto' : `${d.cidade}, ${d.uf}`}<i>{d.contrato}</i></span><span className="cv-prazo">Responde em até {plural(d.prazoResposta, 'dia', 'dias')}</span></div>
      </aside>
    </main>
  )
}

type Grupo = 'esperando' | 'conversando' | 'encerradas'
const GRUPOS: Record<Grupo, CandidatoDTO['status'][]> = { esperando: ['enviada', 'vista'], conversando: ['conversa', 'proposta'], encerradas: ['contratada', 'recusada'] }

/** A empresa rola os candidatos como quem rola o feed. */
export function Triagem() {
  const { id } = useParams()
  const eu = useEu()!
  useTitulo('Triagem')
  const { dados, erro, recarregar, mudar } = useBusca(() => pedir<{ vaga: VagaDTO; candidatos: CandidatoDTO[] }>('GET', `/vagas/${id}/candidatos`), [id])
  useEffect(() => escutar('aviso', (a) => a.tipo === 'candidatura' && recarregar(true)), [recarregar])
  const [grupo, setGrupo] = useState<Grupo>('esperando')
  const [atual, setAtual] = useState<number | null>(null)
  const [acao, setAcao] = useState<'conversa' | 'recusada' | null>(null)
  const [mensagem, setMensagem] = useState('')
  const [indo, setIndo] = useState(false)
  const lista = useMemo(() => (dados?.candidatos ?? []).filter((c) => GRUPOS[grupo].includes(c.status)), [dados, grupo])
  const c = lista.find((x) => x.id === atual) ?? lista[0]

  // Abrir o candidato já avisa a pessoa de que foi vista.
  const vistos = useRef(new Set<number>())
  useEffect(() => {
    if (!c || c.status !== 'enviada' || vistos.current.has(c.id)) return
    vistos.current.add(c.id)
    pedir('POST', `/candidaturas/${c.id}/status`, { status: 'vista' })
      .then(() => mudar((d) => ({ ...d, candidatos: d.candidatos.map((x) => (x.id === c.id ? { ...x, status: 'vista' } : x)) }))).catch(() => {})
  }, [c, mudar])

  async function decidir(status: CandidatoDTO['status'], extra: object = {}) {
    if (!c) return
    setIndo(true)
    try {
      const novo = await pedir<CandidatoDTO>('POST', `/candidaturas/${c.id}/status`, { status, ...extra })
      const i = lista.indexOf(c)
      setAtual((lista[i + 1] ?? lista[i - 1])?.id ?? null)
      mudar((d) => ({ ...d, candidatos: d.candidatos.map((x) => (x.id === c.id ? novo : x)) }))
      setAcao(null)
      dizer({ conversa: `Conversa aberta com ${c.pessoa.nome}`, proposta: 'Proposta registrada. Mande os detalhes na conversa.', contratada: `${c.pessoa.nome} já tem a experiência confirmada no perfil`, recusada: `${c.pessoa.nome} foi avisado, com o motivo`, vista: '', enviada: '', desistiu: '' }[status])
    } catch (e) { reclamar(e) }
    setIndo(false)
  }
  if (erro) return <main className="tela estreita"><Placa><Falhou erro={erro} tentar={recarregar} /></Placa></main>
  if (!dados) return <main className="tela estreita"><Placa><Carregando linhas={8} /></Placa></main>
  const n = (g: Grupo) => dados.candidatos.filter((x) => GRUPOS[g].includes(x.status)).length
  const primeiro = c?.pessoa.nome.split(' ')[0]
  return (
    <main className="tela triagem">
      <header className="cabeca"><Link href="/painel" className="icone" aria-label="Voltar ao painel"><CaretLeftIcon weight="bold" /></Link><h1>{dados.vaga.titulo}</h1></header>
      <Placa>
      <div className="segmento" role="tablist">{(Object.keys(GRUPOS) as Grupo[]).map((g) => <button key={g} role="tab" aria-selected={grupo === g} onClick={() => { setGrupo(g); setAtual(null) }}>{{ esperando: 'Esperando', conversando: 'Conversando', encerradas: 'Encerradas' }[g]}{n(g) > 0 && <small>{n(g)}</small>}</button>)}</div>
      {!c ? <Vazio titulo={grupo === 'esperando' ? 'Ninguém esperando resposta' : 'Nada por aqui'} acao={grupo === 'esperando' && !dados.vaga.postId && dados.vaga.aberta && <Link href={`/criar?vaga=${id}`} className="botao">Gravar vídeo da vaga</Link>}>{grupo === 'esperando' ? 'Quando alguém mostrar interesse, aparece aqui na hora.' : ''}</Vazio> : (
        <div className="triagem-corpo">
          <nav className="triagem-fila" aria-label="Candidatos">{lista.map((x) => <button key={x.id} aria-current={x.id === c.id} onClick={() => setAtual(x.id)}><Foto p={x.pessoa} largura={50} /><span>{x.pessoa.nome.split(' ')[0]}</span></button>)}</nav>
          <div className="triagem-video" key={c.id} style={estiloAura(c.pessoa.aura)}>
            {c.video?.video ? <video src={c.video.video} poster={c.video.poster ?? undefined} autoPlay loop playsInline controls muted /> : <div className="sem-video"><Foto p={c.pessoa} largura={120} /><p>{primeiro} ainda não postou vídeo.</p></div>}
          </div>
          <div className="triagem-dados">
            <Link href={`/u/${c.pessoa.handle}`} className="triagem-nome"><h2>{c.pessoa.nome}</h2><p>{c.pessoa.cargo}, {c.pessoa.cidade} ({c.pessoa.uf})</p></Link>
            <p className={`prazo ${c.atrasada ? 'ruim' : ''}`}><ClockIcon weight="bold" />{GRUPOS.esperando.includes(c.status) ? (c.atrasada ? 'O prazo de resposta venceu' : `Responder em até ${faltam(c.prazo)}`) : STATUS_CANDIDATURA[c.status]}</p>
            {c.recado && <blockquote>{c.recado}</blockquote>}
            {dados.vaga.habilidades.length > 0 && <><h3>Do que a vaga pede</h3><ul className="pede">{dados.vaga.habilidades.map((h) => { const tem = c.combinam.includes(h); const conf = c.pessoa.habilidades.find((x) => x.nome.toLowerCase() === h.toLowerCase())?.confirmacoes ?? 0; return <li key={h} className={tem ? 'tem' : ''}>{tem && <CheckCircleIcon weight="fill" />}{h}<small>{tem ? (conf ? plural(conf, 'confirmação', 'confirmações') : 'sem confirmação') : 'não está no perfil'}</small></li> })}</ul></>}
            {c.pessoa.experiencias.length > 0 && <><h3>Por onde passou</h3><Experiencias lista={c.pessoa.experiencias.slice(0, 4)} /></>}
          </div>
          <div className="triagem-acoes">
            {GRUPOS.esperando.includes(c.status) && <><button className="botao vidro" onClick={() => setAcao('recusada')}>Não desta vez</button><button className="botao" onClick={() => { setMensagem(`Oi, ${primeiro}! Aqui é da ${eu.nome}. Vimos seu trabalho e queremos conversar sobre a vaga de ${dados.vaga.titulo}. Que dia é bom para você?`); setAcao('conversa') }}>Chamar para conversar</button></>}
            {c.status === 'conversa' && <><button className="botao vidro" onClick={() => setAcao('recusada')}>Não desta vez</button><button className="botao vidro" disabled={indo} onClick={() => decidir('proposta')}>Fiz uma proposta</button><button className="botao" disabled={indo} onClick={() => decidir('contratada')}>Contratar</button></>}
            {c.status === 'proposta' && <><button className="botao vidro" onClick={() => setAcao('recusada')}>Não deu certo</button><button className="botao" disabled={indo} onClick={() => decidir('contratada')}>Proposta aceita, contratar</button></>}
          </div>
        </div>)}
      </Placa>
      <Folha aberta={acao === 'conversa'} aoFechar={() => setAcao(null)} titulo={`Chamar ${primeiro}`} className="baixa">
        <div className="confirma"><Campo rotulo="Primeira mensagem"><textarea rows={4} maxLength={2000} value={mensagem} onChange={(e) => setMensagem(e.target.value)} /></Campo><button className="botao" disabled={indo || !mensagem.trim()} onClick={() => decidir('conversa', { mensagem })}>Enviar e abrir conversa</button></div>
      </Folha>
      <Folha aberta={acao === 'recusada'} aoFechar={() => setAcao(null)} titulo="Qual foi o motivo?" className="baixa">
        <div className="menu"><p className="calado">{primeiro} recebe a resposta com este motivo.</p>{MOTIVOS_RECUSA.map((m) => <button key={m} disabled={indo} onClick={() => decidir('recusada', { motivo: m })}>{m}</button>)}</div>
      </Folha>
    </main>
  )
}
