import { useState, type ReactNode } from 'react'
import { Link } from 'wouter'
import { CalendarCheckIcon, CheckCircleIcon, FileTextIcon, MapPinIcon, PlayIcon, SealCheckIcon, UsersThreeIcon, WarningIcon } from '@phosphor-icons/react'
import { faixaSalarial, PERIODOS, STATUS_CANDIDATURA, type VagaDTO } from '../../../shared/dominio.ts'
import { candidatar, useEu } from '../estado.ts'
import { dia, desde, estiloAura, plural } from '../util.ts'
import { Folha, Foto } from './comum.tsx'
import { BotaoPulo } from './Pulo.tsx'

const mil = new Intl.NumberFormat('pt-BR')
/** O salário é a manchete da vaga. */
export function Salario({ v, inteiro }: { v: Pick<VagaDTO, 'salarioMin' | 'salarioMax' | 'periodo'>; inteiro?: boolean }) {
  return (
    <strong className="salario" aria-label={faixaSalarial(v)}>
      <span><small>R$</small>{mil.format(v.salarioMin)}</span>
      {v.salarioMax !== v.salarioMin && <span><small>a</small>{mil.format(v.salarioMax)}</span>}
      {(v.periodo !== 'mes' || inteiro) && <i>{PERIODOS[v.periodo]}</i>}
    </strong>
  )
}
/** O valor de um freela, com o mesmo peso do salário. */
export const Valor = ({ reais }: { reais: number }) => <strong className="salario"><span><small>R$</small>{mil.format(reais)}</span><i>pelo projeto</i></strong>

export function Taxa({ taxa }: { taxa: number | null }) {
  if (taxa == null) return <span className="taxa">Ainda sem histórico de resposta</span>
  const nivel = taxa >= 80 ? 'boa' : taxa >= 60 ? 'media' : 'ruim'
  return <span className={`taxa ${nivel}`}>{nivel === 'boa' ? <SealCheckIcon weight="fill" /> : nivel === 'ruim' ? <WarningIcon weight="fill" /> : null}Responde {taxa}% no prazo</span>
}

/** A vaga como cartão, com a luz da empresa. É assim que ela aparece em lista, no app inteiro. */
export function CartaoVaga({ v, marcada }: { v: VagaDTO; marcada?: boolean }) {
  const ja = v.minhaCandidatura && v.minhaCandidatura !== 'desistiu'
  return (
    <Link href={`/vagas/${v.id}`} className="cartao-vaga" aria-current={marcada} style={estiloAura(v.empresa.aura)}>
      <span className="cv-empresa"><Foto p={v.empresa} largura={28} /><b>{v.empresa.nome}</b></span>
      <Salario v={v} />
      <span className="cv-titulo">{v.titulo}</span>
      <span className="cv-onde">{v.modelo === 'Remoto' ? 'Remoto' : `${v.cidade}, ${v.uf}`}<i>{v.contrato}</i>{v.modelo === 'Híbrido' && <i>Híbrido</i>}</span>
      {ja ? <span className="cv-selo"><CheckCircleIcon weight="fill" />Interesse enviado</span>
        : v.combinam.length > 0 ? <span className="cv-selo">Combina com {v.combinam.slice(0, 2).join(' e ')}</span>
        : <span className="cv-prazo">{v.empresa.taxaResposta != null ? `Responde ${v.empresa.taxaResposta}% no prazo` : `Responde em até ${plural(v.prazoResposta, 'dia', 'dias')}`}</span>}
      {v.poster && <span className="cv-video"><img src={v.poster} alt="" loading="lazy" draggable={false} /><PlayIcon weight="fill" /></span>}
    </Link>
  )
}

export function DetalheVaga({ vaga, aoCandidatar, aoSair, children }: { vaga: VagaDTO; aoCandidatar?: () => void; aoSair?: () => void; children?: ReactNode }) {
  const eu = useEu()
  const [recado, setRecado] = useState('')
  const [comRecado, setComRecado] = useState(false)
  const [passou, setPassou] = useState<number | null>(null)
  const ja = vaga.minhaCandidatura && vaga.minhaCandidatura !== 'desistiu' && !passou

  async function mandar() {
    const r = await candidatar(vaga, recado)
    if (!r) return
    setPassou(r.prazo)
    aoCandidatar?.()
  }

  return (
    <article className="vaga" style={estiloAura(vaga.empresa.aura)}>
      <header className="vaga-topo" data-chao="0">
        <div>
          <Link href={`/u/${vaga.empresa.handle}`} onClick={aoSair} className="vaga-empresa"><Foto p={vaga.empresa} largura={44} /><span><b>{vaga.empresa.nome}</b><Taxa taxa={vaga.empresa.taxaResposta} /></span></Link>
          <h2>{vaga.titulo}</h2>
          <Salario v={vaga} inteiro />
        </div>
        {children}
      </header>
      <div className="vaga-corpo">
        <dl className="fatos">
          <div><FileTextIcon weight="fill" /><dt>Contrato</dt><dd>{vaga.contrato}</dd></div>
          <div><MapPinIcon weight="fill" /><dt>Onde</dt><dd>{vaga.modelo === 'Remoto' ? 'Remoto' : `${vaga.cidade}, ${vaga.uf}`}{vaga.modelo === 'Híbrido' && ' (híbrido)'}</dd></div>
          <div><CalendarCheckIcon weight="fill" /><dt>Responde em até</dt><dd>{plural(vaga.prazoResposta, 'dia', 'dias')}</dd></div>
          <div><UsersThreeIcon weight="fill" /><dt>Vagas</dt><dd>{vaga.vagas}</dd></div>
        </dl>

        <div className="passar">
          {vaga.combinam.length > 0 && !passou && !ja && <p className="combina"><CheckCircleIcon weight="fill" /><span>Você já tem {vaga.combinam.join(', ')}</span></p>}
          {!vaga.aberta ? <p className="calado">Esta vaga foi encerrada.</p>
            : ja ? <p className="ja-passou"><CheckCircleIcon weight="fill" /><b>{STATUS_CANDIDATURA[vaga.minhaCandidatura!]}</b><Link href="/candidaturas" onClick={aoSair}>Acompanhar</Link></p>
            : eu?.tipo === 'empresa' ? (eu.id === vaga.empresa.id ? <Link className="botao largo" href={`/triagem/${vaga.id}`} onClick={aoSair}>Ver quem tem interesse</Link> : <p className="calado">Contas de empresa não se candidatam.</p>)
            : passou ? <p className="ja-passou"><CheckCircleIcon weight="fill" /><span><b>Boa sorte!</b> {vaga.empresa.nome} tem até {dia(passou)} para responder.</span><Link href="/candidaturas" onClick={aoSair}>Acompanhar</Link></p>
            : <>
                <BotaoPulo className="grande" texto="Tenho interesse" aoDisparar={mandar} />
                {eu && (comRecado
                    ? <label className="campo"><span>Recado para a empresa</span><textarea autoFocus rows={2} maxLength={280} value={recado} onChange={(e) => setRecado(e.target.value)} placeholder="Ex.: posso começar em 20 dias" /></label>
                    : <button className="texto-link" onClick={() => setComRecado(true)}>Mandar um recado junto</button>)}
              </>}
        </div>

        <div className="vaga-texto">
          <h3>Como é o trabalho</h3>
          <p className="descricao">{vaga.descricao}</p>
          {vaga.requisitos.length > 0 && <><h3>O que precisa</h3><ul>{vaga.requisitos.map((r) => <li key={r}>{r}</li>)}</ul></>}
          {vaga.beneficios.length > 0 && <><h3>Além do salário</h3><ul>{vaga.beneficios.map((r) => <li key={r}>{r}</li>)}</ul></>}
          <p className="calado">Publicada {desde(vaga.criadoEm)}. {vaga.candidatos ? `${plural(vaga.candidatos, 'pessoa interessada', 'pessoas interessadas')}.` : 'Você pode ser a primeira pessoa.'} O Trampee nunca cobra para você se candidatar.</p>
        </div>
      </div>
    </article>
  )
}

export function FolhaVaga({ vaga, aoFechar }: { vaga: VagaDTO | null; aoFechar: () => void }) {
  return <Folha aberta={!!vaga} aoFechar={aoFechar} titulo="Vaga" className="de-vaga" cor={vaga?.empresa.aura}>{vaga && <DetalheVaga key={vaga.id} vaga={vaga} aoSair={aoFechar} />}</Folha>
}
