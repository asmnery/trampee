// Vocabulário do produto. Servidor e app importam daqui, para nunca divergirem.

/** A aura é a cor de luz de cada perfil: ilumina a tela enquanto o vídeo dele está em cena. */
export const AURAS = {
  amarelo: '#FFCB1F',
  laranja: '#FF9340',
  vermelho: '#FF7060',
  rosa: '#FF8DBB',
  azul: '#6BB0FF',
  ciano: '#3FD2CB',
  verde: '#4FD184',
  lima: '#C5DF3C',
} as const
export type Aura = keyof typeof AURAS
export const NOMES_AURA: Record<Aura, string> = {
  amarelo: 'Amarelo', laranja: 'Laranja', vermelho: 'Vermelho', rosa: 'Rosa',
  azul: 'Azul', ciano: 'Turquesa', verde: 'Verde', lima: 'Lima',
}

export const AREAS = [
  'Gastronomia', 'Elétrica', 'Indústria', 'Construção', 'Logística', 'Saúde',
  'Beleza', 'Moda', 'Tecnologia', 'Design', 'Marketing', 'Vendas', 'Administração', 'Educação', 'Outra',
] as const
export type Area = (typeof AREAS)[number]

export const TIPOS_POST = {
  pitch: 'Apresentação',
  oficio: 'Projeto prático',
  dica: 'Dica de carreira',
  bastidor: 'Rotina',
  vaga: 'Vaga',
  freela: 'Freela',
} as const
export type TipoPost = keyof typeof TIPOS_POST
/** As seis categorias do site, na ordem em que aparecem em Explorar. */
export const CATEGORIAS: Record<TipoPost, { nome: string; resumo: string }> = {
  pitch: { nome: 'Apresentações', resumo: 'Quem é, o que faz e o que procura' },
  oficio: { nome: 'Projetos práticos', resumo: 'O trabalho pronto, na tela' },
  dica: { nome: 'Dicas de carreira', resumo: 'Atalho de quem já passou por isso' },
  vaga: { nome: 'Vagas e estágios', resumo: 'Direto da equipe, com salário' },
  freela: { nome: 'Freelas', resumo: 'Projeto avulso, gente pra dividir' },
  bastidor: { nome: 'Rotina profissional', resumo: 'Como é o dia de verdade' },
}

export const CONTRATOS = ['CLT', 'PJ', 'Freela', 'Temporário', 'Estágio', 'Jovem Aprendiz'] as const
export type Contrato = (typeof CONTRATOS)[number]
export const MODELOS = ['Presencial', 'Híbrido', 'Remoto'] as const
export type Modelo = (typeof MODELOS)[number]
export const PERIODOS = { mes: 'por mês', dia: 'por dia', hora: 'por hora', projeto: 'por projeto' } as const
export type Periodo = keyof typeof PERIODOS

export const UFS = ['AC', 'AL', 'AM', 'AP', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MG', 'MS', 'MT', 'PA', 'PB', 'PE', 'PI', 'PR', 'RJ', 'RN', 'RO', 'RR', 'RS', 'SC', 'SE', 'SP', 'TO'] as const

export const STATUS_CANDIDATURA = {
  enviada: 'Enviada',
  vista: 'Vista pela empresa',
  conversa: 'Chamaram pra conversa',
  proposta: 'Proposta recebida',
  contratada: 'Contratação confirmada',
  recusada: 'Não foi dessa vez',
  desistiu: 'Você desistiu',
} as const
export type StatusCandidatura = keyof typeof STATUS_CANDIDATURA

export const MOTIVOS_RECUSA = [
  'Buscamos mais experiência na área',
  'A vaga foi preenchida',
  'O horário não combinou',
  'A distância até o local pesou',
  'Faltou um requisito obrigatório',
] as const

export const MOTIVOS_DENUNCIA = [
  'Golpe ou cobrança para se candidatar',
  'Vaga falsa ou enganosa',
  'Discriminação ou ofensa',
  'Situação perigosa no trabalho',
  'Usa minha imagem sem permissão',
  'Outro motivo',
] as const

export const DURACAO_MAXIMA = 30
export const TAMANHO_MAXIMO_VIDEO = 200 * 1024 * 1024

export interface PerfilMini {
  id: number
  handle: string
  nome: string
  tipo: 'pessoa' | 'empresa'
  cargo: string
  cidade: string
  uf: string
  aura: Aura
  foto: string | null
  aberto: boolean
  euSigo: boolean
  /** Toquei em "Tenho interesse" neste perfil. */
  euQuero: boolean
  /** O interesse é dos dois lados. */
  match: boolean
}

export interface VagaDTO {
  id: number
  titulo: string
  area: Area
  cidade: string
  uf: string
  modelo: Modelo
  contrato: Contrato
  salarioMin: number
  salarioMax: number
  periodo: Periodo
  descricao: string
  requisitos: string[]
  beneficios: string[]
  habilidades: string[]
  prazoResposta: number
  vagas: number
  aberta: boolean
  criadoEm: number
  empresa: PerfilMini & { taxaResposta: number | null }
  minhaCandidatura: StatusCandidatura | null
  combinam: string[]
  postId: number | null
  poster: string | null
  video: string | null
  candidatos: number
}

export interface PostDTO {
  id: number
  tipo: TipoPost
  legenda: string
  gancho: string
  tags: string[]
  area: Area
  video: string | null
  poster: string | null
  duracao: number
  /** O arquivo não tem faixa de áudio. */
  mudo: boolean
  status: 'processando' | 'pronto' | 'erro'
  criadoEm: number
  autor: PerfilMini
  vaga: VagaDTO | null
  /** Quanto o freela paga, em reais. Só existe em vídeo do tipo freela. */
  valor: number | null
  views: number
  curtidas: number
  comentarios: number
  salvos: number
  euCurti: boolean
  euSalvei: boolean
  motivo?: string
}

export interface ComentarioDTO {
  id: number
  texto: string
  criadoEm: number
  autor: PerfilMini
  meu: boolean
}

export interface ExperienciaDTO {
  id: number
  titulo: string
  lugar: string
  inicio: string
  fim: string | null
  verificada: boolean
}

export interface PerfilDTO extends PerfilMini {
  matricula: string
  bio: string
  area: Area
  interesses: Area[]
  criadoEm: number
  seguidores: number
  seguindo: number
  curtidas: number
  interessados: number
  habilidades: { nome: string; confirmacoes: number; euConfirmei: boolean }[]
  experiencias: ExperienciaDTO[]
  taxaResposta: number | null
  vagasAbertas: number
  souEu: boolean
  euBloqueei: boolean
  podeConversar: boolean
}

export interface CandidaturaDTO {
  id: number
  status: StatusCandidatura
  criadoEm: number
  prazo: number
  respondidaEm: number | null
  motivo: string | null
  atrasada: boolean
  conversaId: number | null
  vaga: VagaDTO
}

export interface CandidatoDTO {
  id: number
  status: StatusCandidatura
  criadoEm: number
  prazo: number
  atrasada: boolean
  recado: string
  pessoa: PerfilDTO
  video: PostDTO | null
  combinam: string[]
}

export interface ConversaDTO {
  id: number
  com: PerfilMini
  ultima: string
  ultimaEm: number
  minha: boolean
  naoLidas: number
  assunto: string | null
}

export interface InteresseDTO {
  quem: PerfilMini
  criadoEm: number
  /** Vídeo que despertou o interesse, quando houve um. */
  post: { id: number; poster: string | null; gancho: string } | null
  conversaId: number | null
}
export interface InteressesDTO { matches: InteresseDTO[]; recebidos: InteresseDTO[]; enviados: InteresseDTO[] }

export interface MensagemDTO {
  id: number
  texto: string
  criadoEm: number
  minha: boolean
}

export interface AvisoDTO {
  id: number
  tipo: 'curtiu' | 'comentou' | 'seguiu' | 'confirmou' | 'candidatura' | 'status' | 'video' | 'interesse' | 'match'
  texto: string
  link: string
  criadoEm: number
  lido: boolean
  de: PerfilMini | null
}

export interface EuDTO {
  id: number
  handle: string
  nome: string
  tipo: 'pessoa' | 'empresa'
  cargo: string
  cidade: string
  uf: string
  aura: Aura
  foto: string | null
  aberto: boolean
  area: Area
  interesses: Area[]
  avisos: number
  mensagens: number
  interessados: number
}

const reais = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 })
export function faixaSalarial(v: { salarioMin: number; salarioMax: number; periodo: Periodo }, curto = false) {
  const faixa = v.salarioMin === v.salarioMax
    ? `R$ ${reais.format(v.salarioMin)}`
    : `R$ ${reais.format(v.salarioMin)} a ${reais.format(v.salarioMax)}`
  return curto && v.periodo === 'mes' ? faixa : `${faixa} ${PERIODOS[v.periodo]}`
}

export type OrdemVagas = 'padrao' | 'salario' | 'resposta'
/** Ordena sem mexer na lista recebida. Salário só se compara por mês: diária, hora e projeto ficam depois. */
export function ordenarVagas<V extends Pick<VagaDTO, 'salarioMin' | 'salarioMax' | 'periodo' | 'prazoResposta'>>(vagas: V[], ordem: OrdemVagas): V[] {
  if (ordem === 'salario') return vagas.toSorted((a, z) => Number(z.periodo === 'mes') - Number(a.periodo === 'mes') || z.salarioMax - a.salarioMax || z.salarioMin - a.salarioMin)
  if (ordem === 'resposta') return vagas.toSorted((a, z) => a.prazoResposta - z.prazoResposta)
  return vagas
}

/** Compara texto sem acento, caixa ou espaço sobrando: "Solda TIG" = "solda tig". */
export function normalizar(texto: string) {
  return texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim().replace(/\s+/g, ' ')
}
