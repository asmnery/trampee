import { useEffect, useState } from 'react'
import { useLocation } from 'wouter'
import { CameraIcon, CaretLeftIcon } from '@phosphor-icons/react'
import { AREAS, AURAS, NOMES_AURA, UFS, type Area, type Aura, type EuDTO, type PerfilMini } from '../../../shared/dominio.ts'
import { pedir } from '../api.ts'
import { dizer, entrou, porta, reclamar, usarCor, useSessao } from '../estado.ts'
import { estiloAura, useBusca, useLoja, useTitulo } from '../util.ts'
import { Campo, Escolha, Etiquetas, Folha, Foto, Placa } from '../pecas/comum.tsx'
import { Simbolo } from '../pecas/Pulo.tsx'

export const SUGESTOES: Partial<Record<Area, string[]>> = {
  Gastronomia: ['Confeitaria', 'Espresso', 'Boas práticas', 'Atendimento', 'Chapa', 'Panificação'],
  Elétrica: ['NR-10', 'NR-35', 'Quadro elétrico', 'Energia solar', 'Aterramento'],
  Indústria: ['Solda TIG', 'Solda MIG', 'NR-34', 'Torno', 'Leitura de desenho técnico'],
  Construção: ['Alvenaria', 'Pintura', 'Hidráulica', 'Marcenaria', 'Drywall'],
  Logística: ['CNH E', 'Empilhadeira', 'Estoque', 'Direção defensiva', 'Amarração de carga'],
  Saúde: ['COREN ativo', 'Punção venosa', 'Triagem', 'Sala de vacina', 'Cuidado com idoso'],
  Beleza: ['Degradê', 'Navalha', 'Manicure', 'Coloração', 'Maquiagem'],
  Moda: ['Costura reta', 'Overloque', 'Modelagem', 'Malha', 'Bordado'],
  Tecnologia: ['React', 'TypeScript', 'Python', 'Testes', 'Suporte'],
  Design: ['Figma', 'Pesquisa com usuário', 'Ilustração', 'Edição de vídeo'],
  Vendas: ['Atendimento', 'Negociação', 'Caixa', 'Pós-venda'],
  Administração: ['Excel', 'Contas a pagar', 'Recrutamento', 'Agenda'],
  Educação: ['Aula particular', 'Educação infantil', 'Planejamento de aula'],
}

/** Porta de entrada: aparece por cima do que a pessoa estava fazendo, sem perder o lugar. */
export function Porta() {
  const { aberta, motivo } = useLoja(porta)
  const { demo } = useSessao()
  const [, ir] = useLocation()
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [indo, setIndo] = useState(false)
  const fechar = () => porta.mudar({ aberta: false, motivo: '' })
  const gente = useBusca(aberta && demo ? () => pedir<{ perfis: PerfilMini[] }>('GET', '/demo/contas') : null, [aberta, demo])

  async function entrar(e: React.FormEvent) {
    e.preventDefault()
    setIndo(true)
    try { const eu = await pedir<EuDTO>('POST', '/entrar', { email, senha }); entrou(eu); setSenha(''); dizer(`Oi, ${eu.nome.split(' ')[0]}`) } catch (er) { reclamarSempre(er) }
    setIndo(false)
  }
  async function usarDemo(p: PerfilMini) {
    try { entrou(await pedir<EuDTO>('POST', '/demo/entrar', { handle: p.handle })); dizer(`Você entrou como ${p.nome}`) } catch (er) { reclamar(er) }
  }
  return (
    <Folha aberta={aberta} aoFechar={fechar} titulo="Entrar" className="de-porta">
      <div className="convite">
        <Simbolo /><p>{motivo || 'Mostre o que você faz.'}</p>
        <button className="botao grande largo" onClick={() => { fechar(); ir('/cadastro') }}>Criar meu perfil</button>
      </div>
      {demo && gente.dados && (
        <section className="contas-demo">
          <h3>Teste com um perfil de exemplo</h3>
          <div>
            {gente.dados.perfis.map((p) => <button key={p.id} onClick={() => usarDemo(p)} style={estiloAura(p.aura)}><Foto p={p} largura={64} /><b>{p.nome}</b><small>{p.tipo === 'empresa' ? 'Empresa' : p.cargo}</small></button>)}
          </div>
        </section>
      )}
      <form className="formulario" onSubmit={entrar}>
        <h3>Já tenho conta</h3>
        <Campo rotulo="E-mail"><input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></Campo>
        <Campo rotulo="Senha"><input type="password" autoComplete="current-password" required value={senha} onChange={(e) => setSenha(e.target.value)} /></Campo>
        <button className="botao vidro" disabled={indo}>{indo ? 'Entrando' : 'Entrar'}</button>
      </form>
    </Folha>
  )
}
const reclamarSempre = (e: unknown) => dizer((e as Error).message, 'erro')

export function Cores({ valor, aoMudar }: { valor: Aura; aoMudar: (c: Aura) => void }) {
  return (
    <fieldset className="campo"><legend>Escolha uma cor</legend>
      <div className="cores">{(Object.keys(AURAS) as Aura[]).map((c) => (
        <label key={c} style={estiloAura(c)}><input type="radio" name="aura" checked={valor === c} onChange={() => aoMudar(c)} /><span /><small>{NOMES_AURA[c]}</small></label>
      ))}</div>
    </fieldset>
  )
}

export function Cadastro() {
  useTitulo('Criar perfil')
  const [, ir] = useLocation()
  const [passo, setPasso] = useState(0)
  const [indo, setIndo] = useState(false)
  const [d, setD] = useState({
    tipo: 'pessoa' as 'pessoa' | 'empresa', nome: '', cargo: '', cidade: '', uf: '', area: '' as Area | '', aura: 'amarelo' as Aura,
    habilidades: [] as string[], interesses: [] as Area[], email: '', senha: '',
  })
  const [foto, setFoto] = useState<{ arquivo: File; url: string } | null>(null)
  const por = (x: Partial<typeof d>) => setD((a) => ({ ...a, ...x }))
  usarCor(d.aura)
  const empresa = d.tipo === 'empresa'
  const passos = empresa ? ['A empresa', 'A cor', 'O acesso'] : ['Você', 'O que você faz', 'Sua cor', 'O acesso']
  const nomePasso = passos[passo]
  useEffect(() => { document.querySelector('.miolo')?.scrollTo({ top: 0 }) }, [passo])

  async function avancar(e: React.FormEvent) {
    e.preventDefault()
    if (passo < passos.length - 1) { setPasso(passo + 1); return }
    setIndo(true)
    try {
      const eu = await pedir<EuDTO>('POST', '/cadastro', d)
      if (foto) await pedir('PUT', '/eu/foto', foto.arquivo).then((r) => (eu.foto = r.foto)).catch(reclamar)
      entrou(eu)
      dizer(empresa ? 'Perfil da empresa pronto. Que tal publicar a primeira vaga?' : 'Seu perfil está no ar')
      ir(empresa ? '/painel' : `/u/${eu.handle}`)
    } catch (er) { dizer((er as Error).message, 'erro') }
    setIndo(false)
  }

  return (
    <main className="tela cadastro" style={estiloAura(d.aura)}>
      <button type="button" className="icone voltar-campo" onClick={() => (passo > 0 ? setPasso(passo - 1) : ir('/'))} aria-label="Voltar"><CaretLeftIcon weight="bold" /></button>
      <div className="previa-perfil" aria-label="Prévia do seu perfil">
        <label className="previa-foto" data-chao="-30" data-peso title={foto ? 'Trocar foto' : 'Pôr foto'}>
          <span>{foto ? <img src={foto.url} alt="" /> : <CameraIcon weight="fill" />}</span>
          <input type="file" className="so-leitor" aria-label={foto ? 'Trocar foto' : 'Pôr foto'} accept="image/jpeg,image/png,image/webp" onChange={(e) => { const a = e.target.files?.[0]; if (a) setFoto({ arquivo: a, url: URL.createObjectURL(a) }); e.target.value = '' }} />
        </label>
        <strong>{d.nome || (empresa ? 'Nome da empresa' : 'Seu nome')}</strong>
        <p>{d.cargo || (empresa ? 'O que ela faz' : 'O que você faz')}{d.cidade && `, ${d.cidade}`}</p>
        <ul>{d.habilidades.slice(0, 6).map((h) => <li key={h}>{h}</li>)}</ul>
        <div aria-hidden="true"><i /><i /><i /></div>
      </div>
      <Placa><form className="formulario" onSubmit={avancar}>
        <div className="passos" role="img" aria-label={`Passo ${passo + 1} de ${passos.length}`}>{passos.map((x, i) => <i key={x} className={i <= passo ? 'foi' : ''} />)}</div>
        <h1>{nomePasso}</h1>
        {passo === 0 && <>
          <Escolha rotulo="Este perfil é de" valor={d.tipo} aoMudar={(tipo) => por({ tipo })} opcoes={[['pessoa', 'Uma pessoa'], ['empresa', 'Uma empresa']]} />
          <Campo rotulo={empresa ? 'Nome da empresa' : 'Seu nome'}><input required minLength={2} maxLength={60} autoComplete={empresa ? 'organization' : 'name'} value={d.nome} onChange={(e) => por({ nome: e.target.value })} /></Campo>
          <Campo rotulo={empresa ? 'O que a empresa faz' : 'O que você faz'}><input required minLength={2} maxLength={60} value={d.cargo} onChange={(e) => por({ cargo: e.target.value })} placeholder={empresa ? 'Padaria de fermentação natural' : 'Dev front-end, soldadora, estudante'} /></Campo>
          <div className="lado-a-lado">
            <Campo rotulo="Cidade"><input required minLength={2} maxLength={60} autoComplete="address-level2" value={d.cidade} onChange={(e) => por({ cidade: e.target.value })} /></Campo>
            <Campo rotulo="Estado"><select required value={d.uf} onChange={(e) => por({ uf: e.target.value })}><option value="" disabled>UF</option>{UFS.map((u) => <option key={u}>{u}</option>)}</select></Campo>
          </div>
          <Campo rotulo="Área"><select required value={d.area} onChange={(e) => por({ area: e.target.value as Area })}><option value="" disabled>Escolha</option>{AREAS.map((a) => <option key={a}>{a}</option>)}</select></Campo>
        </>}
        {nomePasso === 'O que você faz' && <>
          <Etiquetas rotulo="Em que você manda bem" valor={d.habilidades} aoMudar={(habilidades) => por({ habilidades })} max={12} sugestoes={SUGESTOES[d.area as Area]} exemplo="Escreva e aperte Enter" dica="É com isso que o Trampee acha vaga para você." />
          <fieldset className="campo escolha"><legend>O que mais você quer ver</legend><div className="fichas">{AREAS.filter((a) => a !== 'Outra' && a !== d.area).map((a) => (
            <label key={a} className="ficha"><input type="checkbox" checked={d.interesses.includes(a)} onChange={(e) => por({ interesses: e.target.checked ? [...d.interesses, a].slice(0, 8) : d.interesses.filter((x) => x !== a) })} />{a}</label>))}</div></fieldset>
        </>}
        {(nomePasso === 'Sua cor' || nomePasso === 'A cor') && <>
          <Cores valor={d.aura} aoMudar={(aura) => por({ aura })} />
          <p className="calado">A tela fica desta cor quando {empresa ? 'um vídeo da empresa' : 'um vídeo seu'} entra em cena. Para pôr {empresa ? 'o logo' : 'a foto'}, toque no círculo da prévia. Dá para mudar tudo depois.</p>
        </>}
        {nomePasso === 'O acesso' && <>
          <Campo rotulo="E-mail"><input type="email" required maxLength={120} autoComplete="email" value={d.email} onChange={(e) => por({ email: e.target.value })} /></Campo>
          <Campo rotulo="Crie uma senha" dica="Pelo menos 8 caracteres."><input type="password" required minLength={8} maxLength={200} autoComplete="new-password" value={d.senha} onChange={(e) => por({ senha: e.target.value })} /></Campo>
        </>}
        <div className="botoes">{passo > 0 && <button type="button" className="botao vidro grande" onClick={() => setPasso(passo - 1)}>Voltar</button>}<button className="botao grande" disabled={indo}>{passo < passos.length - 1 ? 'Continuar' : indo ? 'Criando' : 'Criar perfil'}</button></div>
        {passo === 0 && <p className="calado">Já tem conta? <button type="button" className="texto-link" onClick={() => porta.mudar({ aberta: true, motivo: '' })}>Entrar</button></p>}
      </form></Placa>
    </main>
  )
}
