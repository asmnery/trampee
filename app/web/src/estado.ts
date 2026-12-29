import type { Aura, EuDTO, PerfilMini, PostDTO, TipoPost, VagaDTO } from '../../shared/dominio.ts'
import { useEffect } from 'react'
import { definirPorta, pedir } from './api.ts'
import { criarLoja, som, useLoja } from './util.ts'

// ---------- recadinho na tela ----------
export interface Toque { id: number; texto: string; tom: 'ok' | 'erro' | 'aviso'; link?: string }
export const toques = criarLoja<Toque[]>([])
let seq = 0
export function dizer(texto: string, tom: Toque['tom'] = 'ok', link?: string) {
  const id = ++seq
  toques.mudar((l) => [...l.slice(-2), { id, texto, tom, link }])
  setTimeout(() => toques.mudar((l) => l.filter((t) => t.id !== id)), tom === 'erro' ? 6000 : 4200)
}
export const reclamar = (e: unknown) => {
  const erro = e as Error & { status?: number }
  if (erro.status !== 401) dizer(erro.message || 'Algo deu errado. Tente de novo.', 'erro')
}

// ---------- sessão ----------
export const sessao = criarLoja<{ eu: EuDTO | null; demo: boolean; pronta: boolean; falhou: boolean }>({ eu: null, demo: false, pronta: false, falhou: false })
export const porta = criarLoja<{ aberta: boolean; motivo: string }>({ aberta: false, motivo: '' })
export const useSessao = () => useLoja(sessao)
export const useEu = () => useLoja(sessao).eu

export async function carregarSessao() {
  try {
    const d = await pedir<{ eu: EuDTO | null; demo: boolean }>('GET', '/eu')
    sessao.mudar({ ...d, pronta: true, falhou: false })
  } catch {
    sessao.mudar((s) => ({ ...s, pronta: true, falhou: !s.eu }))
  }
}
export function abrirPorta(motivo = '') { porta.mudar({ aberta: true, motivo }) }
definirPorta(abrirPorta)
/** true se já tem conta; senão abre a entrada explicando o porquê. */
export function comConta(motivo: string) {
  if (sessao.ler().eu) return true
  abrirPorta(motivo)
  return false
}
export function entrou(eu: EuDTO) {
  esquecerFeeds()
  posts.mudar(new Map())
  sessao.mudar((s) => ({ ...s, eu }))
  porta.mudar({ aberta: false, motivo: '' })
}
export async function sair() {
  await pedir('POST', '/sair').catch(() => {})
  esquecerFeeds()
  posts.mudar(new Map())
  sessao.mudar((s) => ({ ...s, eu: null }))
}

// ---------- vídeos: uma cópia só, para o feed, o perfil e o visor concordarem ----------
export const posts = criarLoja<Map<number, PostDTO>>(new Map())
export function guardarPosts(lista: PostDTO[]) {
  posts.mudar((m) => {
    const novo = new Map(m)
    for (const p of lista) novo.set(p.id, { ...p, motivo: p.motivo ?? m.get(p.id)?.motivo })
    return novo
  })
  return lista.map((p) => p.id)
}
export const usePost = (id: number) => useLoja(posts).get(id)
export function mudarPost(id: number, f: (p: PostDTO) => PostDTO) {
  posts.mudar((m) => {
    const p = m.get(id)
    return p ? new Map(m).set(id, f(p)) : m
  })
}
export async function curtir(id: number, valor?: boolean) {
  const p = posts.ler().get(id)
  if (!p || !comConta('Entre para curtir o vídeo.')) return false
  const quero = valor ?? !p.euCurti
  if (quero === p.euCurti) return quero
  const aplicar = (v: boolean) => mudarPost(id, (q) => (q.euCurti === v ? q : { ...q, euCurti: v, curtidas: q.curtidas + (v ? 1 : -1) }))
  aplicar(quero)
  if (quero) som.toque()
  pedir(quero ? 'PUT' : 'DELETE', `/posts/${id}/curtir`).catch((e) => { aplicar(!quero); reclamar(e) })
  return quero
}
export function salvar(id: number) {
  const p = posts.ler().get(id)
  if (!p || !comConta('Entre para guardar vídeos e ver depois.')) return
  const quero = !p.euSalvei
  const aplicar = (v: boolean) => mudarPost(id, (q) => (q.euSalvei === v ? q : { ...q, euSalvei: v, salvos: q.salvos + (v ? 1 : -1) }))
  aplicar(quero)
  if (quero) dizer('Guardado no seu perfil')
  pedir(quero ? 'PUT' : 'DELETE', `/posts/${id}/salvar`).catch((e) => { aplicar(!quero); reclamar(e) })
}
const mudarAutor = (handle: string, x: Partial<PerfilMini>) =>
  posts.mudar((m) => new Map([...m].map(([k, q]) => [k, q.autor.handle === handle ? { ...q, autor: { ...q.autor, ...x } } : q])))

// ---------- interesse, candidatura e match ----------
/** O pulo que toma a tela: interesse mandado (some sozinho) ou match (abre a conversa). */
export interface Pulo { tipo: 'enviado' | 'match'; titulo: string; texto: string; quem?: PerfilMini; conversaId?: number | null }
export const pulo = criarLoja<Pulo | null>(null)

export async function querer(p: PerfilMini, postId?: number): Promise<{ euQuero: boolean; match: boolean } | null> {
  if (!comConta(`Entre para mostrar interesse em ${p.nome}.`)) return null
  try {
    const r = await pedir<{ euQuero: boolean; match: boolean; conversaId: number | null }>('PUT', `/perfis/${p.handle}/interesse`, { postId })
    mudarAutor(p.handle, { euQuero: r.euQuero, match: r.match })
    if (r.match) {
      som.match()
      pulo.mudar({ tipo: 'match', titulo: 'Deu match!', texto: `Você e ${p.nome} têm interesse um no outro.`, quem: p, conversaId: r.conversaId })
    } else {
      som.pulo()
      pulo.mudar({ tipo: 'enviado', titulo: 'Interesse enviado!', texto: `Se ${p.nome.split(' ')[0]} também quiser, a conversa abre.` })
    }
    return r
  } catch (e) { som.negado(); reclamar(e); return null }
}
export async function desquerer(p: PerfilMini) {
  try {
    await pedir('DELETE', `/perfis/${p.handle}/interesse`)
    mudarAutor(p.handle, { euQuero: false, match: false })
    dizer('Interesse retirado')
    return true
  } catch (e) { reclamar(e); return false }
}
export async function candidatar(v: VagaDTO, recado = '') {
  if (!comConta('Crie seu perfil para se candidatar. Leva um minuto.')) return null
  try {
    const r = await pedir<{ prazo: number }>('POST', `/vagas/${v.id}/candidatar`, { recado })
    for (const p of posts.ler().values()) if (p.vaga?.id === v.id) mudarPost(p.id, (q) => ({ ...q, vaga: { ...q.vaga!, minhaCandidatura: 'enviada' } }))
    som.pulo()
    pulo.mudar({ tipo: 'enviado', titulo: 'Interesse enviado!', texto: `${v.empresa.nome} recebeu seu perfil e tem ${v.prazoResposta === 1 ? '1 dia' : `${v.prazoResposta} dias`} para responder.` })
    return r
  } catch (e) { som.negado(); reclamar(e); return null }
}
export async function conversarCom(handle: string) {
  try { return `/recados/${(await pedir<{ id: number }>('POST', '/conversas', { handle })).id}` } catch (e) { reclamar(e); return null }
}

export async function seguir(p: Pick<PerfilMini, 'handle' | 'nome' | 'euSigo'>) {
  if (!comConta(`Entre para seguir ${p.nome}.`)) return p.euSigo
  const quero = !p.euSigo
  const aplicar = (euSigo: boolean) => mudarAutor(p.handle, { euSigo })
  aplicar(quero)
  try {
    await pedir(quero ? 'PUT' : 'DELETE', `/perfis/${p.handle}/seguir`)
    delete feeds.seguindo
    return quero
  } catch (e) {
    aplicar(!quero)
    reclamar(e)
    return !quero
  }
}

// ---------- posição do feed: ir em Vagas e voltar não perde o lugar ----------
export type Aba = 'voce' | 'vagas' | 'seguindo'
/** Uma aba ou uma das seis categorias de Explorar. */
export type Corrente = Aba | `tipo-${TipoPost}`
export const feeds: Partial<Record<Corrente, { itens: { chave: string; id: number }[]; indice: number }>> = {}
export function esquecerFeeds() { for (const k of Object.keys(feeds)) delete feeds[k as Corrente] }

export const ABAS: [Aba, string][] = [['voce', 'Pra você'], ['vagas', 'Vagas'], ['seguindo', 'Seguindo']]
export const abaFeed = criarLoja<Aba>('voce')
/** Aura de quem está em cena. A luz do app inteiro acompanha. Fora do feed é null e vale a cor da própria pessoa. */
export const corEmCena = criarLoja<Aura | null>(null)
/** Enquanto a tela estiver aberta, a luz do app fica na cor de quem está nela. */
export function usarCor(cor?: Aura | null) {
  useEffect(() => { corEmCena.mudar(cor ?? null); return () => corEmCena.mudar(null) }, [cor])
}

export const comSom = criarLoja(false)

// ---------- tempo real ----------
type Escuta = (dados: any) => void
const escutas = new Map<string, Set<Escuta>>()
export function escutar(evento: string, f: Escuta) {
  const s = escutas.get(evento) ?? new Set()
  s.add(f)
  escutas.set(evento, s)
  return () => { s.delete(f) }
}
/** O navegador só abre seis conexões por site. Aba escondida ou página guardada no histórico devolve a dela. */
export function ligarEventos() {
  let fonte: EventSource | null = abrirEventos()
  let espera = 0
  const desligar = () => { clearTimeout(espera); fonte?.close(); fonte = null }
  const ligar = () => {
    clearTimeout(espera)
    if (fonte) return
    fonte = abrirEventos()
    carregarSessao() // o que chegou enquanto estava desligado
  }
  const mudou = () => { if (document.hidden) espera = window.setTimeout(desligar, 20_000); else ligar() }
  document.addEventListener('visibilitychange', mudou)
  addEventListener('pagehide', desligar)
  addEventListener('pageshow', ligar)
  return () => {
    desligar()
    document.removeEventListener('visibilitychange', mudou)
    removeEventListener('pagehide', desligar)
    removeEventListener('pageshow', ligar)
  }
}
function abrirEventos() {
  const fonte = new EventSource('/api/eventos')
  for (const evento of ['aviso', 'mensagem', 'envio']) fonte.addEventListener(evento, (e) => {
    const dados = JSON.parse((e as MessageEvent).data)
    if (evento === 'aviso') {
      sessao.mudar((s) => (s.eu ? { ...s, eu: { ...s.eu, avisos: s.eu.avisos + 1 } } : s))
      if (dados.tipo === 'interesse' || dados.tipo === 'match') carregarSessao()
      dizer(dados.texto, 'aviso', dados.link)
    }
    if (evento === 'mensagem' && location.pathname !== `/app/recados/${dados.conversaId}`) {
      sessao.mudar((s) => (s.eu ? { ...s, eu: { ...s.eu, mensagens: s.eu.mensagens + 1 } } : s))
      dizer(`${dados.de}: ${dados.mensagem.texto}`, 'aviso', `/recados/${dados.conversaId}`)
    }
    if (evento === 'envio' && dados.postId) {
      if (dados.status === 'pronto') dizer('Seu vídeo está no ar', 'ok', `/v/${dados.postId}`)
      if (dados.status === 'erro') dizer('Não conseguimos converter seu vídeo. Tente enviar outro arquivo.', 'erro')
    }
    escutas.get(evento)?.forEach((f) => f(dados))
  })
  return fonte
}
