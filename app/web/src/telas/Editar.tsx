import { useState } from 'react'
import { Link, useLocation } from 'wouter'
import { CaretLeftIcon, SealCheckIcon, TrashIcon } from '@phosphor-icons/react'
import { AREAS, UFS, type Area, type EuDTO, type PerfilDTO } from '../../../shared/dominio.ts'
import { pedir } from '../api.ts'
import { dizer, esquecerFeeds, reclamar, sair, sessao, useEu } from '../estado.ts'
import { useBusca, useTitulo } from '../util.ts'
import { Campo, Carregando, Etiquetas, Falhou, Folha, Placa } from '../pecas/comum.tsx'
import { Cores, SUGESTOES } from './Entrar.tsx'

export function Editar() {
  const eu = useEu()!
  useTitulo('Editar perfil')
  const { dados, erro, recarregar } = useBusca(() => pedir<PerfilDTO>('GET', `/perfis/${eu.handle}`), [eu.id])
  return <main className="tela estreita"><header className="cabeca"><Link href={`/u/${eu.handle}`} className="icone" aria-label="Voltar"><CaretLeftIcon weight="bold" /></Link><h1>Editar perfil</h1></header>
    <Placa>{erro ? <Falhou erro={erro} tentar={recarregar} /> : !dados ? <Carregando linhas={8} /> : <Formulario p={dados} />}</Placa></main>
}

function Formulario({ p }: { p: PerfilDTO }) {
  const [, ir] = useLocation()
  const [d, setD] = useState({
    nome: p.nome, handle: p.handle, cargo: p.cargo, cidade: p.cidade, uf: p.uf, bio: p.bio, area: p.area, aura: p.aura,
    habilidades: p.habilidades.map((h) => h.nome), interesses: p.interesses,
    experiencias: p.experiencias.map((e) => ({ ...e, id: e.id as number | undefined })),
  })
  const [indo, setIndo] = useState(false)
  const [apagando, setApagando] = useState(false)
  const [senha, setSenha] = useState('')
  const por = (x: Partial<typeof d>) => setD((a) => ({ ...a, ...x }))
  const mexer = (i: number, x: Partial<(typeof d.experiencias)[number]>) => por({ experiencias: d.experiencias.map((e, j) => (j === i ? { ...e, ...x } : e)) })
  const pessoa = p.tipo === 'pessoa'

  async function guardar(e: React.FormEvent) {
    e.preventDefault()
    setIndo(true)
    try {
      const eu = await pedir<EuDTO>('PATCH', '/eu', d)
      sessao.mudar((s) => ({ ...s, eu }))
      esquecerFeeds()
      dizer('Perfil atualizado')
      ir(`/u/${eu.handle}`)
    } catch (er) { reclamar(er) }
    setIndo(false)
  }
  async function apagar(e: React.FormEvent) {
    e.preventDefault()
    try { await pedir('DELETE', '/eu', { senha }); await sair(); dizer('Conta apagada'); ir('/') } catch (er) { reclamar(er) }
  }
  return (<>
    <form className="formulario" onSubmit={guardar}>
      <div className="lado-a-lado nomes">
        <Campo rotulo="Nome"><input required maxLength={60} value={d.nome} onChange={(e) => por({ nome: e.target.value })} /></Campo>
        <Campo rotulo="Seu @"><input required maxLength={24} value={d.handle} autoCapitalize="none" onChange={(e) => por({ handle: e.target.value.toLowerCase() })} /></Campo>
      </div>
      <Campo rotulo={pessoa ? 'O que você faz' : 'O que a empresa faz'}><input required maxLength={60} value={d.cargo} onChange={(e) => por({ cargo: e.target.value })} /></Campo>
      <Campo rotulo="Descrição" dica={`${d.bio.length} de 300`}><textarea rows={3} maxLength={300} value={d.bio} onChange={(e) => por({ bio: e.target.value })} /></Campo>
      <div className="lado-a-lado">
        <Campo rotulo="Cidade"><input required maxLength={60} value={d.cidade} onChange={(e) => por({ cidade: e.target.value })} /></Campo>
        <Campo rotulo="Estado"><select value={d.uf} onChange={(e) => por({ uf: e.target.value })}>{UFS.map((u) => <option key={u}>{u}</option>)}</select></Campo>
      </div>
      <Campo rotulo="Área"><select value={d.area} onChange={(e) => por({ area: e.target.value as Area })}>{AREAS.map((a) => <option key={a}>{a}</option>)}</select></Campo>
      <Cores valor={d.aura} aoMudar={(aura) => por({ aura })} />
      {pessoa && <>
        <Etiquetas rotulo="Manda bem em" valor={d.habilidades} aoMudar={(habilidades) => por({ habilidades })} max={12} sugestoes={SUGESTOES[d.area]} />
        <fieldset className="campo"><legend>Por onde passou</legend>
          {d.experiencias.map((e, i) => (
            <div className="experiencia-editar" key={e.id ?? `n${i}`}>
              {e.verificada ? <p><b>{e.titulo}</b>, {e.lugar}<small className="verificada"><SealCheckIcon weight="fill" />Confirmada pela empresa. Só dá para remover.</small></p> : <>
                <input required aria-label="Cargo" placeholder="Cargo" maxLength={60} value={e.titulo} onChange={(x) => mexer(i, { titulo: x.target.value })} />
                <input required aria-label="Lugar" placeholder="Lugar" maxLength={60} value={e.lugar} onChange={(x) => mexer(i, { lugar: x.target.value })} />
                <label>De<input required type="month" value={e.inicio} onChange={(x) => mexer(i, { inicio: x.target.value })} /></label>
                <label>Até<input type="month" value={e.fim ?? ''} onChange={(x) => mexer(i, { fim: x.target.value || null })} /></label>
              </>}
              <button type="button" className="icone" aria-label={`Remover ${e.titulo || 'experiência'}`} onClick={() => por({ experiencias: d.experiencias.filter((_, j) => j !== i) })}><TrashIcon /></button>
            </div>
          ))}
          <button type="button" className="botao vidro pequeno" onClick={() => por({ experiencias: [...d.experiencias, { id: undefined, titulo: '', lugar: '', inicio: '', fim: null, verificada: false }] })}>Pôr experiência</button>
          <small>Deixe “até” vazio se ainda trabalha lá.</small>
        </fieldset>
      </>}
      <div className="botoes grudado"><button className="botao" disabled={indo}>{indo ? 'Salvando' : 'Salvar perfil'}</button><button type="button" className="botao vidro" onClick={() => ir(`/u/${p.handle}`)}>Cancelar</button></div>
      <p className="calado"><button type="button" className="texto-link perigo" onClick={() => setApagando(true)}>Apagar minha conta</button></p>
    </form>
      <Folha aberta={apagando} aoFechar={() => setApagando(false)} titulo="Apagar a conta?" className="baixa">
        <div className="confirma">
          <p>Vídeos, candidaturas, conversas e confirmações saem na hora. Não dá para desfazer.</p>
          <Campo rotulo="Sua senha"><input type="password" autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} /></Campo>
          <button type="button" className="botao perigo" disabled={!senha} onClick={apagar}>Apagar para sempre</button>
          <button type="button" className="botao vidro" onClick={() => setApagando(false)}>Manter a conta</button>
        </div>
      </Folha>
  </>)
}
