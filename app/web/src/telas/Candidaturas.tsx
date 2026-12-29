import { useEffect, useState } from 'react'
import { Link } from 'wouter'
import { STATUS_CANDIDATURA, type CandidaturaDTO, type StatusCandidatura } from '../../../shared/dominio.ts'
import { pedir } from '../api.ts'
import { dizer, escutar, reclamar } from '../estado.ts'
import { dia, faltam, desde, estiloAura, useBusca, useTitulo } from '../util.ts'
import { Carregando, Falhou, Foto, Placa, Vazio } from '../pecas/comum.tsx'

const ETAPAS: [StatusCandidatura, string][] = [['enviada', 'Enviada'], ['vista', 'Vista'], ['conversa', 'Conversa'], ['proposta', 'Proposta'], ['contratada', 'Contratação']]

export function Candidaturas() {
  useTitulo('Minhas candidaturas')
  const { dados, erro, recarregar } = useBusca(() => pedir<CandidaturaDTO[]>('GET', '/candidaturas'), [])
  const [desistindo, setDesistindo] = useState(0)
  useEffect(() => escutar('aviso', (a) => a.tipo === 'status' && recarregar(true)), [recarregar])
  async function desistir(vagaId: number) {
    try { await pedir('DELETE', `/vagas/${vagaId}/candidatar`); dizer('Candidatura retirada'); setDesistindo(0); recarregar(true) } catch (e) { reclamar(e) }
  }
  return (
    <main className="tela estreita">
      <header className="cabeca"><h1>Candidaturas</h1></header>
      <Placa>{erro ? <Falhou erro={erro} tentar={recarregar} /> : !dados ? <Carregando /> : !dados.length
        ? <Vazio titulo="Nenhuma candidatura ainda" acao={<Link href="/vagas" className="botao">Ver vagas</Link>}>Segure “Tenho interesse” numa vaga e solte. Ela aparece aqui com o prazo que a empresa tem para responder.</Vazio>
        : <div className="candidaturas">{dados.map((k) => {
            const i = ETAPAS.findIndex(([s]) => s === k.status)
            const viva = i >= 0
            return (
              <article key={k.id} className={`candidatura ${k.status}`} style={estiloAura(k.vaga.empresa.aura)}>
                <Link href={`/vagas/${k.vaga.id}`} className="pessoa-link"><Foto p={k.vaga.empresa} largura={46} /><span><b>{k.vaga.titulo}</b><small>{k.vaga.empresa.nome}, enviada {desde(k.criadoEm)}</small></span></Link>
                {viva && <ol className="etapas" aria-label={`Situação: ${STATUS_CANDIDATURA[k.status]}`}>{ETAPAS.map(([s, nome], j) => <li key={s} className={j < i ? 'foi' : j === i ? 'aqui' : ''}><i />{nome}</li>)}</ol>}
                <p className="situacao">
                  {k.atrasada ? <><b className="ruim">A empresa passou do prazo</b> ({dia(k.prazo)}). Isso já baixou a taxa de resposta dela.</>
                    : k.status === 'enviada' || k.status === 'vista' ? <>{k.vaga.empresa.nome} tem mais <b>{faltam(k.prazo)}</b> para responder, até {dia(k.prazo)}.</>
                    : k.status === 'conversa' ? 'A empresa quer conversar com você.'
                    : k.status === 'proposta' ? 'Você recebeu uma proposta. Os detalhes estão na conversa.'
                    : k.status === 'contratada' ? <><b className="boa">Parabéns!</b> A experiência entrou no seu perfil, confirmada pela empresa.</>
                    : k.status === 'recusada' ? <><b>Não foi dessa vez.</b> Motivo: {k.motivo?.toLowerCase()}.</>
                    : 'Você retirou esta candidatura.'}
                </p>
                <div className="botoes">
                  {k.conversaId && viva && i >= 2 && <Link href={`/recados/${k.conversaId}`} className="botao pequeno">Abrir conversa</Link>}
                  {viva && i < 4 && (desistindo === k.id
                    ? <><button className="botao perigo pequeno" onClick={() => desistir(k.vaga.id)}>Retirar mesmo</button><button className="botao vidro pequeno" onClick={() => setDesistindo(0)}>Manter</button></>
                    : <button className="texto-link" onClick={() => setDesistindo(k.id)}>Retirar candidatura</button>)}
                </div>
              </article>)
          })}</div>}</Placa>
    </main>
  )
}
