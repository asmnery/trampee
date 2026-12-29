import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'wouter'
import { CameraIcon, CaretLeftIcon, ChatCircleDotsIcon, CheckIcon, PencilSimpleIcon, PlayIcon, PlusIcon, SealCheckIcon, SignOutIcon } from '@phosphor-icons/react'
import { TIPOS_POST, type PerfilDTO, type PostDTO, type VagaDTO } from '../../../shared/dominio.ts'
import { pedir } from '../api.ts'
import { carregarSessao, comConta, conversarCom, dizer, escutar, reclamar, sair, usarCor, useEu } from '../estado.ts'
import { contar, estiloAura, mesAno, useBusca, useTitulo } from '../util.ts'
import { BotaoSeguir, Carregando, Falhou, Placa, Vazio } from '../pecas/comum.tsx'
import { Interesse } from '../pecas/Pulo.tsx'
import { CartaoVaga, Taxa } from '../pecas/Vaga.tsx'

export function GradeVideos({ posts, sufixo }: { posts: PostDTO[]; sufixo: string }) {
  return (
    <div className="grade-videos">
      {posts.map((p) => (
        <Link key={p.id} href={`/v/${p.id}?${sufixo}`} className="quadro" style={estiloAura(p.autor.aura)} aria-label={`${TIPOS_POST[p.tipo]}: ${p.gancho || p.legenda.slice(0, 60)}`}>
          {p.poster && <img src={p.poster} alt="" loading="lazy" />}
          {p.status !== 'pronto' ? <span className="quadro-estado">{p.status === 'erro' ? 'Não converteu' : 'Convertendo'}</span> : <b>{p.gancho}</b>}
          <small><PlayIcon weight="fill" />{contar(p.views)}</small>
        </Link>
      ))}
    </div>
  )
}

export function Perfil() {
  const { handle } = useParams()
  const eu = useEu()
  const { dados: p, erro, recarregar, mudar } = useBusca(() => pedir<PerfilDTO>('GET', `/perfis/${handle}`), [handle, eu?.id])
  useTitulo(p?.nome ?? 'Perfil')
  if (erro) return <main className="tela estreita"><Placa><Falhou erro={erro} tentar={recarregar} /></Placa></main>
  if (!p) return <main className="tela estreita"><Placa><Carregando linhas={8} /></Placa></main>
  return <Aberto key={p.handle} p={p} mudar={mudar} recarregar={() => recarregar(true)} />
}

function Aberto({ p, mudar, recarregar }: { p: PerfilDTO; mudar: (f: (p: PerfilDTO) => PerfilDTO) => void; recarregar: () => void }) {
  const [, ir] = useLocation()
  usarCor(p.aura)
  const [aba, setAba] = useState<'videos' | 'vagas' | 'guardados'>('videos')
  const videos = useBusca(() => pedir<PostDTO[]>('GET', `/perfis/${p.handle}/posts`), [p.handle, p.euBloqueei])
  const vagas = useBusca(p.tipo === 'empresa' ? () => pedir<VagaDTO[]>('GET', `/perfis/${p.handle}/vagas`) : null, [p.handle])
  const guardados = useBusca(p.souEu && aba === 'guardados' ? () => pedir<PostDTO[]>('GET', '/salvos') : null, [p.souEu, aba])
  useEffect(() => (p.souEu ? escutar('envio', () => videos.recarregar(true)) : undefined), [p.souEu]) // eslint-disable-line react-hooks/exhaustive-deps

  async function trocarFoto(f: File) {
    try {
      const { foto } = await pedir<{ foto: string }>('PUT', '/eu/foto', f)
      mudar((q) => ({ ...q, foto }))
      carregarSessao()
      dizer('Foto nova no perfil')
    } catch (e) { reclamar(e) }
  }
  async function confirmar(nome: string, ja: boolean) {
    if (!comConta('Entre para confirmar habilidades.')) return
    const por = (v: boolean) => mudar((q) => ({ ...q, habilidades: q.habilidades.map((h) => (h.nome === nome ? { ...h, euConfirmei: v, confirmacoes: h.confirmacoes + (v ? 1 : -1) } : h)) }))
    por(!ja)
    try { await pedir(ja ? 'DELETE' : 'PUT', `/perfis/${p.handle}/habilidades/${encodeURIComponent(nome)}`) } catch (e) { por(ja); reclamar(e) }
  }
  async function conversar() {
    const onde = await conversarCom(p.handle)
    if (onde) ir(onde)
  }
  async function alternarAberto() {
    try {
      await pedir('PATCH', '/eu', { aberto: !p.aberto })
      mudar((q) => ({ ...q, aberto: !q.aberto }))
      carregarSessao()
      dizer(p.aberto ? 'Selo retirado do perfil' : 'Seu perfil agora diz: aberto a propostas')
    } catch (e) { reclamar(e) }
  }

  return (
    <main className="tela perfil" style={estiloAura(p.aura)}>
      {!p.souEu && <button className="icone voltar-campo" onClick={() => (history.length > 1 ? history.back() : ir('/'))} aria-label="Voltar"><CaretLeftIcon weight="bold" /></button>}

      <div className="perfil-lado">
        <header>
          <div data-chao="-46" data-peso className={`perfil-foto ${p.tipo === 'empresa' ? 'de-empresa' : ''}`}>
            <span>{p.foto ? <img src={p.foto} alt={`Foto de ${p.nome}`} /> : <b>{p.nome[0]}</b>}</span>
            {p.souEu && <label title="Trocar foto"><CameraIcon weight="fill" /><input type="file" className="so-leitor" aria-label="Trocar foto" accept="image/jpeg,image/png,image/webp" onChange={(e) => { const f = e.target.files?.[0]; if (f) trocarFoto(f); e.target.value = '' }} /></label>}
          </div>
          <h1>{p.nome}{p.experiencias.some((e) => e.verificada) && <SealCheckIcon weight="fill" aria-label="Tem experiência confirmada por empresa" />}</h1>
          <p className="perfil-cargo">{p.cargo}<small>{p.cidade}, {p.uf}</small></p>
          {p.tipo === 'empresa' ? <Taxa taxa={p.taxaResposta} /> : p.aberto && <span className="selo-aberto"><i />Aberto a propostas</span>}
          <div className="numeros"><span><b>{contar(p.seguidores)}</b>{p.seguidores === 1 ? 'seguidor' : 'seguidores'}</span><span><b>{contar(p.curtidas)}</b>{p.curtidas === 1 ? 'curtida' : 'curtidas'}</span><span><b>{contar(p.interessados)}</b>{p.interessados === 1 ? 'interessado' : 'interessados'}</span></div>
          <div className="botoes">
            {p.souEu ? <>
                <Link href="/editar" className="botao vidro"><PencilSimpleIcon weight="bold" />Editar perfil</Link>
                {p.tipo === 'pessoa' ? <Link href="/candidaturas" className="botao vidro">Candidaturas</Link> : <Link href="/painel" className="botao vidro">Painel</Link>}
                <button className="icone vidro" onClick={async () => { await sair(); ir('/') }} aria-label="Sair da conta"><SignOutIcon weight="bold" /></button>
              </>
              : p.euBloqueei ? <button className="botao vidro" onClick={async () => { await pedir('DELETE', `/perfis/${p.handle}/bloquear`).catch(reclamar); recarregar() }}>Desbloquear</button>
              : <><Interesse p={p} aoMudar={(x) => { mudar((q) => ({ ...q, ...x })); recarregar() }} /><BotaoSeguir p={p} aoMudar={recarregar} />{p.podeConversar && !p.match && <button className="icone vidro" onClick={conversar} aria-label={`Conversar com ${p.nome}`}><ChatCircleDotsIcon weight="fill" /></button>}</>}
          </div>
          {p.bio && <p className="bio">{p.bio}</p>}
          {p.souEu && p.tipo === 'pessoa' && (
            <button className="chave" role="switch" aria-checked={p.aberto} onClick={alternarAberto}><span><b>Aberto a propostas</b><small>{p.aberto ? 'O selo está no seu perfil' : 'Ligue para o selo aparecer no perfil'}</small></span><i /></button>
          )}
        </header>

        {p.habilidades.length > 0 && <section><h2>Manda bem em</h2>
          <ul className="habilidades">{p.habilidades.map((h) => (
            <li key={h.nome}>{p.souEu
              ? <span className="habilidade">{h.nome}{h.confirmacoes > 0 && <small>{h.confirmacoes}</small>}</span>
              : <button className="habilidade" aria-pressed={h.euConfirmei} title={h.euConfirmei ? 'Você confirmou' : 'Confirmar que manda bem'} onClick={() => confirmar(h.nome, h.euConfirmei)}>{h.euConfirmei ? <CheckIcon weight="bold" /> : <PlusIcon weight="bold" />}{h.nome}{h.confirmacoes > 0 && <small>{h.confirmacoes}</small>}</button>}
            </li>))}</ul>
          {!p.souEu && <p className="calado">Já viu trabalhando? Toque na habilidade para confirmar.</p>}</section>}

        {p.experiencias.length > 0 && <section><h2>Por onde passou</h2><Experiencias lista={p.experiencias} /></section>}
      </div>

      <div className="perfil-videos">
        <section>
          {p.tipo !== 'empresa' && !p.souEu ? <h2 className="so-leitor">Vídeos</h2> : <div className="segmento" role="tablist">
            <button role="tab" aria-selected={aba === 'videos'} onClick={() => setAba('videos')}>Vídeos</button>
            {p.tipo === 'empresa' && <button role="tab" aria-selected={aba === 'vagas'} onClick={() => setAba('vagas')}>Vagas{p.vagasAbertas > 0 && <small>{p.vagasAbertas}</small>}</button>}
            {p.souEu && <button role="tab" aria-selected={aba === 'guardados'} onClick={() => setAba('guardados')}>Guardados</button>}
          </div>}
          {aba === 'videos' && (videos.erro ? <Falhou erro={videos.erro} tentar={videos.recarregar} /> : !videos.dados ? <Carregando linhas={3} /> : videos.dados.length ? <GradeVideos posts={videos.dados} sufixo={`de=${p.handle}`} />
            : <Vazio titulo={p.souEu ? 'Mostre seu trabalho' : 'Nenhum vídeo ainda'} acao={p.souEu && <Link href="/criar" className="botao">Gravar vídeo</Link>}>{p.souEu ? 'Dez segundos do seu trabalho valem mais que uma página de currículo.' : `${p.nome} ainda não postou.`}</Vazio>)}
          {aba === 'vagas' && (!vagas.dados ? <Carregando linhas={3} /> : vagas.dados.length ? <div className="lista-vagas">{vagas.dados.map((v) => <CartaoVaga key={v.id} v={v} />)}</div> : <Vazio titulo="Nenhuma vaga aberta" />)}
          {aba === 'guardados' && (!guardados.dados ? <Carregando linhas={3} /> : guardados.dados.length ? <GradeVideos posts={guardados.dados} sufixo="guardados=1" /> : <Vazio titulo="Nada guardado">Toque no marcador de um vídeo para ele aparecer aqui. Só você vê.</Vazio>)}
        </section>
      </div>
    </main>
  )
}

export function Experiencias({ lista }: { lista: PerfilDTO['experiencias'] }) {
  return (
    <ol className="experiencias">{lista.map((e) => (
      <li key={e.id} className={e.fim ? '' : 'atual'}><b>{e.titulo}</b><span>{e.lugar}</span><small>{mesAno(e.inicio)} até {e.fim ? mesAno(e.fim) : 'hoje'}</small>
        {e.verificada && <small className="verificada"><SealCheckIcon weight="fill" />Confirmada pela empresa</small>}</li>))}</ol>
  )
}
