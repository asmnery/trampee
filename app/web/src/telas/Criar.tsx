import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useSearch } from 'wouter'
import { ArrowsClockwiseIcon, CaretLeftIcon, UploadSimpleIcon } from '@phosphor-icons/react'
import { AREAS, DURACAO_MAXIMA, faixaSalarial, TAMANHO_MAXIMO_VIDEO, TIPOS_POST, type Area, type PostDTO, type TipoPost, type VagaDTO } from '../../../shared/dominio.ts'
import { enviarVideo, pedir } from '../api.ts'
import { dizer, reclamar, usarCor, useEu } from '../estado.ts'
import { estiloAura, som, useBusca, useTitulo } from '../util.ts'
import { Campo, Escolha, Etiquetas, Placa } from '../pecas/comum.tsx'
import { CARA_DO_TIPO } from '../pecas/areas.tsx'
import { Salario, Valor } from '../pecas/Vaga.tsx'
import { SUGESTOES } from './Entrar.tsx'

interface Roteiro { tipo: TipoPost; nome: string; para: string; falas: [segundos: number, texto: string][] }
const ROTEIROS: Roteiro[] = [
  { tipo: 'oficio', nome: 'Projeto prático', para: 'O trabalho pronto, na tela', falas: [
    [3, 'Comece com o resultado ou a mão já trabalhando'], [10, 'Mostre a parte mais difícil'], [7, 'Conte um detalhe que só quem faz sabe'], [5, 'Termine com tudo pronto'] ] },
  { tipo: 'pitch', nome: 'Apresentação', para: 'Quem é você e o que procura', falas: [
    [5, 'Seu nome e o que você faz'], [10, 'Um trabalho de que você tem orgulho, com número'], [8, 'O que você quer: função, lugar, horário'], [5, 'Quando pode começar'] ] },
  { tipo: 'dica', nome: 'Dica de carreira', para: 'Um erro comum e o atalho', falas: [
    [4, 'Diga o erro: “Se você faz isso, para agora”'], [8, 'Mostre o que acontece quando dá errado'], [10, 'Faça do jeito certo'], [4, 'Repita a dica numa frase'] ] },
  { tipo: 'freela', nome: 'Freela', para: 'Projeto avulso, com valor', falas: [
    [4, 'O que precisa ser feito e quanto paga'], [9, 'Mostre o projeto ou um exemplo do que quer'], [7, 'Prazo e o que a pessoa precisa saber'], [4, 'Peça para segurarem “Tenho interesse”'] ] },
  { tipo: 'vaga', nome: 'Vaga ou estágio', para: 'A equipe, o lugar e o salário', falas: [
    [4, 'O cargo e o salário, logo de cara'], [10, 'O lugar e as pessoas com quem vai trabalhar'], [8, 'O que é difícil nesse trabalho'], [4, 'Quando começa'] ] },
  { tipo: 'bastidor', nome: 'Rotina', para: 'Como é o dia de verdade', falas: [
    [4, 'Comece pelo início do seu dia'], [10, 'Mostre alguém trabalhando ou a sua mesa'], [8, 'Uma coisa boa e uma difícil daí'] ] },
]

export function Criar() {
  const eu = useEu()!
  useTitulo('Criar vídeo')
  const busca = new URLSearchParams(useSearch())
  const vagaInicial = Number(busca.get('vaga')) || null
  const [tipo, setTipo] = useState<TipoPost>(vagaInicial ? 'vaga' : 'oficio')
  usarCor(CARA_DO_TIPO[tipo][1])
  const [gravando, setGravando] = useState(false)
  const [arquivo, setArquivo] = useState<Blob | null>(null)
  const servem = ROTEIROS.filter((r) => r.tipo !== (eu.tipo === 'empresa' ? 'pitch' : 'vaga'))
  const roteiro = servem.find((r) => r.tipo === tipo) ?? servem[0]
  // A câmera ao vivo só existe em endereço seguro. Fora disso, o próprio celular abre a câmera dele.
  const temCamera = typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia

  const escolher = (f?: File) => {
    if (!f) return
    if (f.size > TAMANHO_MAXIMO_VIDEO) return dizer('O vídeo passa de 200 MB. Corte um pedaço e tente de novo.', 'erro')
    setArquivo(f)
  }
  if (gravando) return <Gravador roteiro={roteiro} aoFechar={() => setGravando(false)} aoGravar={(b) => { setGravando(false); setArquivo(b) }} />
  if (arquivo) return <Detalhes arquivo={arquivo} tipo={roteiro.tipo} vagaInicial={vagaInicial} voltar={() => setArquivo(null)} />
  const total = roteiro.falas.reduce((n, [d]) => n + d, 0)
  return (
    <main className="tela criar">
      <header className="cabeca"><h1>O que você vai mostrar?</h1></header>
      <Placa>
        <div className="roteiros" role="radiogroup" aria-label="Tipo de vídeo">
          {servem.map((r) => {
            const [Desenho, cor] = CARA_DO_TIPO[r.tipo]
            return <label key={r.tipo} className="roteiro" style={estiloAura(cor)}><input type="radio" name="roteiro" checked={roteiro.tipo === r.tipo} onChange={() => setTipo(r.tipo)} />
              <span><Desenho weight="fill" /><b>{r.nome}</b><small>{r.para}</small></span></label>
          })}
        </div>
        <div className="criar-lado" style={estiloAura(CARA_DO_TIPO[roteiro.tipo][1])}>
          <h2>Roteiro de {total} segundos</h2>
          <ol className="falas" key={roteiro.tipo}>{roteiro.falas.map(([s, t]) => <li key={t}><b>{s}<small>s</small></b><span>{t}</span></li>)}</ol>
          <div className="botoes">
            {temCamera ? <button className="botao grande" onClick={() => setGravando(true)}><i className="bola-rec" />Gravar com o roteiro</button>
              : <label className="botao grande"><i className="bola-rec" />Gravar<input type="file" accept="video/*" capture="environment" className="so-leitor" onChange={(e) => escolher(e.target.files?.[0])} /></label>}
            <label className="botao grande vidro"><UploadSimpleIcon weight="bold" />Escolher vídeo pronto<input type="file" accept="video/*" className="so-leitor" onChange={(e) => escolher(e.target.files?.[0])} /></label>
          </div>
          <p className="calado">Vídeo em pé, de até {DURACAO_MAXIMA} segundos. Os primeiros 3 decidem se a pessoa fica.{eu.tipo === 'empresa' && <> Ainda não criou a vaga? <Link href="/nova-vaga">Criar vaga</Link></>}</p>
        </div>
      </Placa>
    </main>
  )
}

function Gravador({ roteiro, aoFechar, aoGravar }: { roteiro: Roteiro; aoFechar: () => void; aoGravar: (b: Blob) => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const gravador = useRef<MediaRecorder | null>(null)
  const [lado, setLado] = useState<'user' | 'environment'>(roteiro.tipo === 'pitch' ? 'user' : 'environment')
  const [erro, setErro] = useState('')
  const [fase, setFase] = useState<'pronto' | 'contando' | 'gravando'>('pronto')
  const [conta, setConta] = useState(3)
  const [t, setT] = useState(0)
  const fluxo = useRef<MediaStream | null>(null)

  useEffect(() => {
    let vale = true
    fluxo.current?.getTracks().forEach((x) => x.stop())
    navigator.mediaDevices.getUserMedia({ video: { facingMode: lado, width: { ideal: 1080 }, height: { ideal: 1920 }, aspectRatio: { ideal: 9 / 16 } }, audio: { echoCancellation: true, noiseSuppression: true } })
      .then((s) => {
        if (!vale) return s.getTracks().forEach((x) => x.stop())
        fluxo.current = s
        s.getVideoTracks()[0]?.addEventListener('ended', () => vale && setErro('A câmera parou de responder. Feche outros aplicativos que usam a câmera e tente de novo.'))
        if (video.current) video.current.srcObject = s
      })
      .catch((e) => vale && setErro(e.name === 'NotAllowedError' ? 'O navegador não liberou a câmera. Libere nas permissões do site e volte aqui.' : 'Não achamos uma câmera neste aparelho. Você pode escolher um vídeo pronto.'))
    return () => { vale = false }
  }, [lado])
  useEffect(() => () => { fluxo.current?.getTracks().forEach((x) => x.stop()); if (gravador.current?.state === 'recording') { gravador.current.onstop = null; gravador.current.stop() } }, [])

  useEffect(() => {
    if (fase !== 'contando') return
    if (conta === 0) { iniciar(); return }
    const r = setTimeout(() => setConta(conta - 1), 800)
    return () => clearTimeout(r)
  }, [fase, conta]) // eslint-disable-line react-hooks/exhaustive-deps

  const parar = useCallback(() => gravador.current?.state === 'recording' && gravador.current.stop(), [])
  function iniciar() {
    const tipo = ['video/mp4;codecs=avc1,mp4a.40.2', 'video/webm;codecs=h264,opus', 'video/webm;codecs=vp9,opus', 'video/webm'].find((m) => MediaRecorder.isTypeSupported(m))
    const g = new MediaRecorder(fluxo.current!, { mimeType: tipo, videoBitsPerSecond: 5_000_000 })
    const partes: Blob[] = []
    g.ondataavailable = (e) => { if (e.data.size) partes.push(e.data) }
    g.onstop = () => aoGravar(new Blob(partes, { type: g.mimeType }))
    gravador.current = g
    g.start(500)
    setT(0)
    setFase('gravando')
  }
  useEffect(() => {
    if (fase !== 'gravando') return
    const ini = performance.now()
    const r = setInterval(() => { const s = (performance.now() - ini) / 1000; setT(s); if (s >= DURACAO_MAXIMA) parar() }, 100)
    return () => clearInterval(r)
  }, [fase, parar])

  const total = roteiro.falas.reduce((s, [d]) => s + d, 0)
  let antes = 0
  const iAgora = roteiro.falas.findIndex(([d]) => (antes += d) > t)
  const fala = roteiro.falas[iAgora === -1 ? roteiro.falas.length - 1 : iAgora]
  return (
    <main className="gravador">
      {erro ? <div className="vazio claro"><h2>Sem câmera por aqui</h2><p>{erro}</p><button className="botao" onClick={aoFechar}>Voltar</button></div> : <>
        <video ref={video} autoPlay playsInline muted className={lado === 'user' ? 'espelho' : ''} />
        <div className="gravador-topo">
          <button className="icone" onClick={aoFechar} aria-label="Sair do gravador"><CaretLeftIcon weight="bold" /></button>
          <div className="trechos" aria-hidden="true">{roteiro.falas.map(([d, x], i) => { const ini = roteiro.falas.slice(0, i).reduce((s, [q]) => s + q, 0); return <i key={x} style={{ flexGrow: d, '--foi': Math.max(0, Math.min(1, (t - ini) / d)) } as React.CSSProperties} /> })}</div>
          <button className="icone" disabled={fase !== 'pronto'} onClick={() => setLado(lado === 'user' ? 'environment' : 'user')} aria-label="Virar a câmera"><ArrowsClockwiseIcon weight="bold" /></button>
        </div>
        <p className="deixa" aria-live="polite" key={fala[1]}>{t > total ? 'Já dá para encerrar' : fala[1]}</p>
        {fase === 'contando' && <b className="contagem-grande" key={conta}>{conta}</b>}
        <div className="gravador-pe">
          <span className="tempo">{Math.floor(t)} s</span>
          <button className={`gravar ${fase}`} aria-label={fase === 'gravando' ? 'Parar de gravar' : 'Começar a gravar'} disabled={fase === 'contando'}
            onClick={() => { if (fase === 'gravando') parar(); else { som.toque(); setConta(3); setFase('contando') } }}><i /></button>
        </div>
      </>}
    </main>
  )
}

function Detalhes({ arquivo, tipo, vagaInicial, voltar }: { arquivo: Blob; tipo: TipoPost; vagaInicial: number | null; voltar: () => void }) {
  const eu = useEu()!
  const [, ir] = useLocation()
  const [url] = useState(() => URL.createObjectURL(arquivo))
  useEffect(() => () => URL.revokeObjectURL(url), [url])
  const [d, setD] = useState({ gancho: '', legenda: '', tags: [] as string[], valor: '', area: (eu.area ?? 'Outra') as Area, vagaId: vagaInicial })
  const por = (x: Partial<typeof d>) => setD((a) => ({ ...a, ...x }))
  const [parte, setParte] = useState(0)
  const [erro, setErro] = useState('')
  const [indo, setIndo] = useState(false)
  const envio = useRef<ReturnType<typeof enviarVideo> | null>(null)
  const publicado = useRef(false)
  const vagas = useBusca(tipo === 'vaga' ? () => pedir<VagaDTO[]>('GET', `/perfis/${eu.handle}/vagas`) : null, [tipo])
  const vaga = vagas.dados?.find((v) => v.id === d.vagaId)

  // O envio começa já, enquanto a pessoa escreve a legenda.
  const subir = useCallback(() => {
    setErro('')
    setParte(0)
    const e = enviarVideo(arquivo, setParte)
    envio.current = e
    e.pronto.catch((x) => { if (envio.current === e) setErro(x.message) })
  }, [arquivo])
  useEffect(() => { subir(); return () => { if (!publicado.current) { const e = envio.current; envio.current = null; e?.cancelar() } } }, [subir])

  async function publicar(e: React.FormEvent) {
    e.preventDefault()
    setIndo(true)
    try {
      const envioId = await envio.current!.pronto
      await pedir<PostDTO>('POST', '/posts', { ...d, valor: tipo === 'freela' ? Number(d.valor) || null : null, area: vaga?.area ?? d.area, envioId, tipo })
      publicado.current = true
      dizer('Publicado. O vídeo entra no feed assim que converter.')
      ir(`/u/${eu.handle}`)
    } catch (er) { reclamar(er); setIndo(false) }
  }
  return (
    <main className="tela publicar">
      <div className="previa" style={estiloAura(eu.aura)}>
        <video src={url} autoPlay loop muted playsInline />
        <div className="previa-pe"><span className="selo">{TIPOS_POST[tipo]}</span>{vaga && <Salario v={vaga} />}{tipo === 'freela' && Number(d.valor) > 0 && <Valor reais={Number(d.valor)} />}{d.gancho && <p className="gancho">{d.gancho}</p>}<small><b>{eu.nome}</b> {eu.cargo}</small></div>
      </div>
      <Placa><form className="formulario" onSubmit={publicar}>
        <h2>Quase no ar</h2>
        <p className={`subida ${erro ? 'erro' : ''}`} style={{ '--foi': parte } as React.CSSProperties} role="status">
          {erro ? <>{erro} <button type="button" className="texto-link" onClick={subir}>Tentar de novo</button></> : parte < 1 ? `Subindo o vídeo: ${Math.round(parte * 100)}%` : 'Vídeo no servidor'}</p>
        {tipo === 'freela' && <Campo rotulo="Quanto paga pelo projeto" dica="Freela aqui também entra com valor na tela."><input required inputMode="numeric" value={d.valor} onChange={(e) => por({ valor: e.target.value.replace(/\D/g, '').slice(0, 6) })} placeholder="3500" /></Campo>}
        <Campo rotulo="Texto no vídeo" opcional dica="Uma frase curta que faça a pessoa parar de rolar."><input maxLength={60} value={d.gancho} onChange={(e) => por({ gancho: e.target.value })} placeholder="Meu primeiro projeto em React" /></Campo>
        <Campo rotulo="Legenda" dica={`${d.legenda.length} de 500`}><textarea rows={3} maxLength={500} value={d.legenda} onChange={(e) => por({ legenda: e.target.value })} placeholder="Conte o que está acontecendo e um detalhe que só quem faz sabe" /></Campo>
        {tipo === 'vaga'
          ? vagas.dados?.length === 0 ? <p className="motivo">Você ainda não tem vaga aberta. <Link href="/nova-vaga">Criar vaga</Link></p>
            : <Escolha rotulo="Qual vaga este vídeo divulga" valor={String(d.vagaId ?? '')} aoMudar={(v) => por({ vagaId: Number(v) })} opcoes={(vagas.dados ?? []).map((v) => [String(v.id), `${v.titulo}, ${faixaSalarial(v, true)}`] as const)} />
          : <Campo rotulo="Área"><select value={d.area} onChange={(e) => por({ area: e.target.value as Area })}>{AREAS.map((a) => <option key={a}>{a}</option>)}</select></Campo>}
        <Etiquetas rotulo="Habilidades que aparecem" valor={d.tags} aoMudar={(tags) => por({ tags })} max={5} sugestoes={vaga?.habilidades ?? SUGESTOES[d.area]} exemplo="Ex.: React" dica="Levam o vídeo a quem trabalha com isso. Até 5." />
        <div className="botoes"><button type="button" className="botao vidro grande" onClick={voltar} disabled={indo}>Trocar vídeo</button><button className="botao grande" disabled={indo || !!erro || (tipo === 'vaga' && !d.vagaId) || (tipo === 'freela' && !Number(d.valor))}>{indo ? 'Publicando' : 'Publicar'}</button></div>
      </form></Placa>
    </main>
  )
}
