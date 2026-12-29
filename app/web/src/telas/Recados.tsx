import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, useLocation, useParams, useSearch } from 'wouter'
import { CaretLeftIcon, PaperPlaneRightIcon } from '@phosphor-icons/react'
import type { AvisoDTO, ConversaDTO, InteresseDTO, InteressesDTO, MensagemDTO, VagaDTO } from '../../../shared/dominio.ts'
import { pedir } from '../api.ts'
import { carregarSessao, escutar, reclamar, sessao, useEu } from '../estado.ts'
import { desde, estiloAura, haQuanto, hora, useBusca, useLargo, useTitulo } from '../util.ts'
import { Carregando, Falhou, Folha, Foto, Placa, Vazio } from '../pecas/comum.tsx'
import { Interesse } from '../pecas/Pulo.tsx'
import { DetalheVaga } from '../pecas/Vaga.tsx'

export function Recados() {
  const { id: pedido } = useParams()
  const largo = useLargo()
  const eu = useEu()!
  const [, ir] = useLocation()
  const pedida = new URLSearchParams(useSearch()).get('aba')
  const aba = pedida === 'interesses' || pedida === 'avisos' ? pedida : 'conversas'
  const conversas = useBusca(() => pedir<ConversaDTO[]>('GET', '/conversas'), [eu.id])
  // No computador há lugar para as duas colunas: a conversa mais recente já vem aberta.
  const id = pedido ?? (largo && aba === 'conversas' && conversas.dados?.length ? String(conversas.dados[0].id) : undefined)
  const setAba = (a: 'conversas' | 'interesses' | 'avisos') => ir(`/recados${pedido ? `/${pedido}` : ''}${a === 'conversas' ? '' : `?aba=${a}`}`, { replace: true })
  useTitulo('Recados')
  useEffect(() => escutar('mensagem', () => conversas.recarregar(true)), [conversas.recarregar])
  if (pedido && !largo) return <Conversa key={id} id={Number(id)} />
  return (
    <main className="tela duas-colunas">
      <section className="coluna-lista">
        <header className="cabeca"><h1>Recados</h1></header>
        <Placa className="lista">
        <div className="segmento" role="tablist">
          <button role="tab" aria-selected={aba === 'conversas'} onClick={() => setAba('conversas')}>Conversas{eu.mensagens > 0 && <i className="bolha">{eu.mensagens}</i>}</button>
          <button role="tab" aria-selected={aba === 'interesses'} onClick={() => setAba('interesses')}>Interesses{eu.interessados > 0 && <i className="bolha">{eu.interessados}</i>}</button>
          <button role="tab" aria-selected={aba === 'avisos'} onClick={() => setAba('avisos')}>Avisos{eu.avisos > 0 && <i className="bolha">{eu.avisos}</i>}</button>
        </div>
        {aba === 'avisos' ? <Avisos /> : aba === 'interesses' ? <Interesses />
          : conversas.erro ? <Falhou erro={conversas.erro} tentar={conversas.recarregar} />
          : !conversas.dados ? <Carregando />
          : !conversas.dados.length ? <Vazio titulo="Nenhuma conversa ainda">A conversa abre quando dá match ou quando uma empresa chama você. Assim ninguém recebe mensagem de estranho.</Vazio>
          : <div className="conversas">{conversas.dados.map((c) => (
              <Link key={c.id} href={`/recados/${c.id}`} className={`conversa-linha ${c.naoLidas ? 'nova' : ''}`} aria-current={c.id === Number(id)}>
                <Foto p={c.com} largura={50} /><span><b>{c.com.nome}</b>{c.assunto && <em>{c.assunto}</em>}<small>{c.minha && 'Você: '}{c.ultima || 'Diga oi'}</small></span>
                <time>{haQuanto(c.ultimaEm)}{c.naoLidas > 0 && <i className="bolha">{c.naoLidas}</i>}</time>
              </Link>))}</div>}
        </Placa>
      </section>
      {largo && <aside className="coluna-detalhe conversa-lado">{id ? <Conversa key={id} id={Number(id)} aoLer={() => conversas.recarregar(true)} /> : <Vazio titulo="Escolha uma conversa">Ela abre aqui do lado.</Vazio>}</aside>}
    </main>
  )
}

/** Quem quer falar comigo, com quem deu match e quem ainda não respondeu. */
function Interesses() {
  const { dados, erro, recarregar } = useBusca(() => pedir<InteressesDTO>('GET', '/interesses'), [])
  useEffect(() => escutar('aviso', (a) => (a.tipo === 'interesse' || a.tipo === 'match') && recarregar(true)), [recarregar])
  if (erro) return <Falhou erro={erro} tentar={recarregar} />
  if (!dados) return <Carregando />
  const { matches, recebidos, enviados } = dados
  if (!matches.length && !recebidos.length && !enviados.length) return <Vazio titulo="Nenhum interesse ainda" acao={<Link href="/" className="botao">Ver vídeos</Link>}>Segure “Tenho interesse” no vídeo de alguém. Se for dos dois lados, dá match e a conversa abre.</Vazio>
  const mudou = () => { recarregar(true); carregarSessao() }
  const cartao = (i: InteresseDTO) => (
    <article key={i.quem.id} className="interesse" style={estiloAura(i.quem.aura)}>
      {i.post?.poster && <Link href={`/v/${i.post.id}`} className="interesse-video" aria-label={`Ver o vídeo ${i.post.gancho}`}><img src={i.post.poster} alt="" loading="lazy" /></Link>}
      <Link href={`/u/${i.quem.handle}`} className="pessoa-link"><Foto p={i.quem} largura={50} /><span><b>{i.quem.nome}</b><small>{i.quem.cargo}</small><small>{i.post?.gancho ? `Por “${i.post.gancho}”, ` : 'Enviado '}{desde(i.criadoEm)}</small></span></Link>
      <Interesse p={i.quem} aoMudar={mudou} />
    </article>
  )
  return (
    <div className="interesses">
      {matches.length > 0 && <section><h2>Deu match</h2><div className="matches">{matches.map((i) => <Link key={i.quem.id} href={i.conversaId ? `/recados/${i.conversaId}` : `/u/${i.quem.handle}`}><Foto p={i.quem} largura={70} /><b>{i.quem.nome.split(' ')[0]}</b></Link>)}</div></section>}
      {recebidos.length > 0 && <section><h2>Querem falar com você</h2>{recebidos.map(cartao)}</section>}
      {enviados.length > 0 && <section><h2>Esperando resposta</h2>{enviados.map(cartao)}</section>}
    </div>
  )
}

function Avisos() {
  const { dados, erro, recarregar } = useBusca(() => pedir<AvisoDTO[]>('GET', '/avisos'), [])
  useEffect(() => escutar('aviso', () => recarregar(true)), [recarregar])
  useEffect(() => {
    if (!dados?.some((a) => !a.lido)) return
    pedir('POST', '/avisos/lidos').then(() => sessao.mudar((s) => (s.eu ? { ...s, eu: { ...s.eu, avisos: 0 } } : s))).catch(() => {})
  }, [dados])
  if (erro) return <Falhou erro={erro} tentar={recarregar} />
  if (!dados) return <Carregando />
  if (!dados.length) return <Vazio titulo="Nenhum aviso">Curtidas, comentários e respostas de vaga aparecem aqui.</Vazio>
  return <div className="avisos">{dados.map((a) => (
    <Link key={a.id} href={a.link} className={`aviso ${a.lido ? '' : 'novo'}`}>{a.de && <Foto p={a.de} largura={40} />}<span>{a.texto}</span><time>{haQuanto(a.criadoEm)}</time></Link>))}</div>
}

function Conversa({ id, aoLer }: { id: number; aoLer?: () => void }) {
  const [, ir] = useLocation()
  const largo = useLargo()
  const [texto, setTexto] = useState('')
  const [verVaga, setVerVaga] = useState(false)
  const fim = useRef<HTMLDivElement>(null)
  const { dados, erro, recarregar, mudar } = useBusca(() => pedir<ConversaDTO & { vaga: VagaDTO | null; mensagens: MensagemDTO[] }>('GET', `/conversas/${id}`), [id])
  const pronta = !!dados
  useTitulo(dados?.com.nome ?? 'Conversa')
  useEffect(() => { if (pronta) { carregarSessao(); aoLer?.() } }, [pronta]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => escutar('mensagem', (d) => {
    if (d.conversaId !== id) return
    mudar((c) => ({ ...c, mensagens: [...c.mensagens, d.mensagem] }))
    pedir('POST', `/conversas/${id}/lida`).catch(() => {})
  }), [id, mudar])
  useLayoutEffect(() => { fim.current?.scrollIntoView({ block: 'end' }) }, [dados?.mensagens.length])

  async function mandar(e?: React.FormEvent) {
    e?.preventDefault()
    const t = texto.trim()
    if (!t) return
    const provisoria = { id: -Date.now(), texto: t, criadoEm: Date.now(), minha: true }
    mudar((c) => ({ ...c, mensagens: [...c.mensagens, provisoria] }))
    setTexto('')
    try {
      const m = await pedir<MensagemDTO>('POST', `/conversas/${id}/mensagens`, { texto: t })
      mudar((c) => ({ ...c, mensagens: c.mensagens.map((x) => (x.id === provisoria.id ? m : x)) }))
      aoLer?.()
    } catch (er) {
      mudar((c) => ({ ...c, mensagens: c.mensagens.filter((x) => x.id !== provisoria.id) }))
      setTexto(t)
      reclamar(er)
    }
  }
  if (erro) return <Falhou erro={erro} tentar={recarregar} />
  if (!dados) return <Carregando />
  let diaAntes = ''
  return (
    <section className="conversa">
      <header data-chao={largo ? undefined : 4}>
        {!largo && <button className="icone" onClick={() => ir('/recados')} aria-label="Voltar"><CaretLeftIcon weight="bold" /></button>}
        <Link href={`/u/${dados.com.handle}`} className="pessoa-link"><Foto p={dados.com} largura={38} /><span><b>{dados.com.nome}</b><small>{dados.com.cargo}</small></span></Link>
        {dados.vaga && <button className="botao vidro pequeno" onClick={() => setVerVaga(true)}>Ver vaga</button>}
      </header>
      <div className="mensagens">
        {dados.mensagens.map((m) => {
          const d = new Date(m.criadoEm).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })
          const mudou = d !== diaAntes
          diaAntes = d
          return <div key={m.id} className="mensagem-bloco">{mudou && <p className="dia">{d}</p>}<p className={`mensagem ${m.minha ? 'minha' : ''}`}>{m.texto}<time>{hora(m.criadoEm)}</time></p></div>
        })}
        <div ref={fim} />
      </div>
      <form className="escrever" onSubmit={mandar}>
        <textarea rows={1} value={texto} maxLength={2000} placeholder="Escreva uma mensagem" aria-label="Mensagem" onChange={(e) => setTexto(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && matchMedia('(pointer: fine)').matches) { e.preventDefault(); mandar() } }} />
        <button className="icone cheio" disabled={!texto.trim()} aria-label="Enviar"><PaperPlaneRightIcon weight="fill" /></button>
      </form>
      <Folha aberta={verVaga} aoFechar={() => setVerVaga(false)} titulo="Vaga" className="de-vaga" cor={dados.vaga?.empresa.aura}>{dados.vaga && <DetalheVaga vaga={dados.vaga} aoSair={() => setVerVaga(false)} />}</Folha>
    </section>
  )
}
