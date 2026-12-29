import type { Context } from 'hono'
import { HTTPException } from 'hono/http-exception'
import { z } from 'zod'
import type { Banco, Linha } from './banco.ts'
import type { Consultas } from './consultas.ts'
import type { AoVivo } from './ao-vivo.ts'
import type { Midia } from './midia.ts'
import type { AvisoDTO } from '../shared/dominio.ts'
import { Limite } from './seguranca.ts'

export interface Ctx {
  banco: Banco
  consultas: Consultas
  aoVivo: AoVivo
  midia: Midia
  demo: boolean
  cadastrosPorHora: number
}
export type Env = { Variables: { usuario: Linha | null } }
export type C = Context<Env>

export function negar(status: 400 | 401 | 403 | 404 | 409 | 413 | 429 | 503, mensagem: string): never {
  throw new HTTPException(status, { message: mensagem })
}
export function logado(c: C): Linha {
  return c.get('usuario') ?? negar(401, 'Entre na sua conta para fazer isso.')
}
export function numero(c: C, nome = 'id') {
  const n = Number(c.req.param(nome))
  return Number.isSafeInteger(n) && n > 0 ? n : negar(404, 'Não encontramos o que você procurava.')
}
export async function ler<T extends z.ZodType>(c: C, esquema: T): Promise<z.infer<T>> {
  const bruto = await c.req.json().catch(() => negar(400, 'Não entendemos o que foi enviado.'))
  const r = esquema.safeParse(bruto)
  if (!r.success) negar(400, r.error.issues[0]?.message ?? 'Confira os campos.')
  return r.data as z.infer<T>
}
export const texto = (campo: string, min: number, max: number) =>
  z.string({ error: `Preencha ${campo}.` }).trim()
    .min(min, min <= 1 ? `Preencha ${campo}.` : `Escreva ${campo} com pelo menos ${min} letras.`)
    .max(max, `Use até ${max} letras em ${campo}.`)

const ritmo = { comentario: new Limite(12, 60_000), mensagem: new Limite(40, 60_000), envio: new Limite(20, 3_600_000), seguir: new Limite(60, 60_000), interesse: new Limite(30, 60_000) }
export function segurar(tipo: keyof typeof ritmo, usuarioId: number) {
  if (!ritmo[tipo].passou(String(usuarioId))) negar(429, 'Você foi rápido demais. Espere um minutinho e tente de novo.')
}

export function avisar(x: Ctx, para: number, tipo: AvisoDTO['tipo'], de: number | null, textoAviso: string, link: string) {
  if (para === de) return
  if (de && x.consultas.bloqueado(para, de)) return
  // Curtir, descurtir e curtir de novo não vira três avisos.
  if (tipo === 'curtiu' || tipo === 'seguiu' || tipo === 'confirmou' || tipo === 'interesse') {
    const repetido = x.banco.um('select 1 from avisos where usuario_id = ? and tipo = ? and de_id is ? and link = ? and criado_em > ?',
      para, tipo, de, link, Date.now() - 86_400_000)
    if (repetido) return
  }
  x.banco.rodar('insert into avisos (usuario_id, tipo, de_id, texto, link, criado_em) values (?,?,?,?,?,?)', para, tipo, de, textoAviso, link, Date.now())
  x.aoVivo.mandar(para, 'aviso', { texto: textoAviso, link, tipo })
}
