// O algoritmo do feed. Funções puras: recebem dados, devolvem ordem. Nada de banco aqui,
// para dar para testar e ajustar os pesos sem medo.

import { normalizar, type TipoPost } from '../shared/dominio.ts'

export interface Candidato {
  id: number
  autorId: number
  autorNome: string
  tipo: TipoPost
  area: string
  tags: string[]
  cidade: string
  uf: string
  criadoEm: number
  views: number
  completos: number
  curtidas: number
  salvos: number
  comentarios: number
  /** Quantas vezes este usuário já viu, e quando foi a última. */
  visto: number
  vistoEm: number
}

export interface Gosto {
  area: string | null
  interesses: string[]
  habilidades: string[]
  cidade: string
  uf: string
  segue: Set<number>
  /** De -1 (sempre pula) a 1 (sempre vê até o fim), por área e por autor. */
  porArea: Map<string, number>
  porAutor: Map<number, number>
}

export const GOSTO_VAZIO: Gosto = {
  area: null, interesses: [], habilidades: [], cidade: '', uf: '',
  segue: new Set(), porArea: new Map(), porAutor: new Map(),
}

export interface Pontuado { c: Candidato; nota: number; motivo: string; afim: boolean }

const DIA = 86_400_000

/** Média puxada para o esperado enquanto há poucas views: vídeo novo não nasce nem morto nem campeão. */
export function taxaSuave(acertos: number, total: number, esperado: number, peso = 12) {
  return (acertos + esperado * peso) / (total + peso)
}

export function pontuar(c: Candidato, g: Gosto, agora: number): Pontuado {
  let afinidade = 0
  let motivo = ''
  // O primeiro motivo que bate é o que explica o vídeo, então a ordem vai do mais pessoal ao mais geral.
  const some = (pontos: number, porque: string) => {
    afinidade += pontos
    if (!motivo && pontos > 0) motivo = porque
  }

  const minhas = new Set(g.habilidades.map(normalizar))
  const emComum = c.tags.filter((t) => minhas.has(normalizar(t)))

  if (g.segue.has(c.autorId)) some(1.1, `Você segue ${c.autorNome}`)
  if (emComum.length) some(0.7 + 0.25 * Math.min(emComum.length, 3), `Tem a ver com ${emComum[0]}, que está no seu perfil`)
  if (g.area === c.area) some(0.7, `É da sua área: ${c.area}`)
  else if (g.interesses.includes(c.area)) some(0.6, `Você escolheu ver ${c.area}`)
  const gostoArea = g.porArea.get(c.area) ?? 0
  some(0.9 * gostoArea, `Você costuma ver ${c.area} até o fim`)
  some(0.6 * (g.porAutor.get(c.autorId) ?? 0), `Você costuma ver os vídeos de ${c.autorNome}`)
  if (g.cidade && normalizar(g.cidade) === normalizar(c.cidade)) some(0.45, `Perto de você, em ${c.cidade}`)
  else if (g.uf && g.uf === c.uf) some(0.2, `Do seu estado, ${c.uf}`)

  const retencao = taxaSuave(c.completos, c.views, 0.4)
  const reacao = taxaSuave(c.curtidas + 2 * c.salvos + 1.5 * c.comentarios, c.views, 0.12)
  const qualidade = 0.9 * retencao + 0.8 * Math.min(reacao, 1)

  const idade = Math.max(0, agora - c.criadoEm) / DIA
  const novidade = 0.6 * Math.exp(-idade / 5)

  let nota = afinidade + qualidade + novidade
  if (c.visto) {
    // Já visto não some, só espera: volta aos poucos ao longo de duas semanas.
    const descanso = Math.min(1, (agora - c.vistoEm) / (14 * DIA))
    nota *= 0.12 + 0.6 * descanso / Math.sqrt(c.visto)
  }
  return { c, nota, motivo: motivo || 'Em alta no Trampee', afim: afinidade > 0.15 }
}

export interface OpcoesFeed {
  agora: number
  quantos: number
  /** 0 a 1. Trocar por função fixa deixa o teste previsível. */
  sorteio?: () => number
  /** Autor dos últimos vídeos já mostrados, para a página nova não repetir na emenda. */
  autoresAntes?: number[]
  misturar?: boolean
}

export function montarFeed(candidatos: Candidato[], g: Gosto, o: OpcoesFeed): Pontuado[] {
  const sorteio = o.sorteio ?? Math.random
  const fila = candidatos
    .map((c) => {
      const p = pontuar(c, g, o.agora)
      return { ...p, nota: p.nota * (0.92 + 0.16 * sorteio()) }
    })
    .sort((a, b) => b.nota - a.nota)

  const saida: Pontuado[] = []
  const autores = [...(o.autoresAntes ?? [])]
  const temGosto = fila.some((p) => p.afim)

  while (saida.length < o.quantos && fila.length) {
    const vagasRecentes = saida.slice(-2).some((p) => p.c.tipo === 'vaga')
    const podeAutor = (p: Pontuado) => autores.at(-1) !== p.c.autorId
    const podeVaga = (p: Pontuado) => o.misturar === false || p.c.tipo !== 'vaga' || !vagasRecentes

    let i = -1
    // A cada seis, um de fora da bolha: é assim que a pessoa descobre outra profissão.
    const descoberta = o.misturar !== false && temGosto && saida.length % 6 === 5
    if (descoberta) i = fila.findIndex((p) => !p.afim && !p.c.visto && podeAutor(p) && podeVaga(p))
    const achouDescoberta = i >= 0
    // Aqui é rede de trabalho: três vídeos sem vaga, o próximo é a melhor vaga ainda não vista.
    if (i < 0 && o.misturar !== false && saida.length >= 3 && saida.slice(-3).every((p) => p.c.tipo !== 'vaga'))
      i = fila.findIndex((p) => p.c.tipo === 'vaga' && !p.c.visto && podeAutor(p))
    if (i < 0) i = fila.findIndex((p) => podeAutor(p) && podeVaga(p))
    if (i < 0) i = fila.findIndex(podeAutor)
    if (i < 0) i = 0

    const [p] = fila.splice(i, 1)
    if (achouDescoberta) p.motivo = `Pra você conhecer: ${p.c.area}`
    saida.push(p)
    autores.push(p.c.autorId)
  }
  return saida
}

export interface Assistida { area: string; autorId: number; ms: number; duracao: number; completo: boolean; curtiu: boolean; salvou: boolean }

/** Aprende com o que a pessoa viu. Ver 40% é neutro, pular é negativo, ver tudo é positivo. */
export function aprenderGosto(vistas: Assistida[]) {
  const soma = (mapa: Map<any, { s: number; n: number }>, chave: unknown, v: number) => {
    const a = mapa.get(chave) ?? { s: 0, n: 0 }
    mapa.set(chave, { s: a.s + v, n: a.n + 1 })
  }
  const areas = new Map<string, { s: number; n: number }>()
  const autores = new Map<number, { s: number; n: number }>()
  for (const v of vistas) {
    const parte = v.completo ? 1 : Math.min(1, v.ms / Math.max(1000, v.duracao * 1000))
    let sinal = parte < 0.4 ? (parte - 0.4) / 0.4 : (parte - 0.4) / 0.6
    if (v.curtiu) sinal += 0.5
    if (v.salvou) sinal += 0.7
    sinal = Math.max(-1, Math.min(1, sinal))
    soma(areas, v.area, sinal)
    soma(autores, v.autorId, sinal)
  }
  const fechar = <K>(m: Map<K, { s: number; n: number }>) =>
    new Map([...m].map(([k, { s, n }]) => [k, s / (n + 2)] as const))
  return { porArea: fechar(areas), porAutor: fechar(autores) }
}
