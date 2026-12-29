import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

const scrypt = promisify(scryptCb) as (senha: string, sal: Buffer, tam: number) => Promise<Buffer>

export async function cifrarSenha(senha: string) {
  const sal = randomBytes(16)
  const chave = await scrypt(senha.normalize('NFKC'), sal, 64)
  return `${sal.toString('hex')}:${chave.toString('hex')}`
}

export async function conferirSenha(senha: string, guardada: string) {
  const [sal, chave] = guardada.split(':')
  if (!sal || !chave) return false
  const certa = Buffer.from(chave, 'hex')
  const testada = await scrypt(senha.normalize('NFKC'), Buffer.from(sal, 'hex'), 64)
  return certa.length === testada.length && timingSafeEqual(certa, testada)
}

/** Usada quando o e-mail não existe, para a resposta demorar o mesmo e não entregar quem tem conta. */
export const SENHA_FANTASMA = `${'0'.repeat(32)}:${'0'.repeat(128)}`

export const novoToken = () => randomBytes(32).toString('base64url')
export const digerir = (token: string) => createHash('sha256').update(token).digest('hex')

/** Limite simples por chave, em memória. Basta para um servidor só. */
export class Limite {
  private usos = new Map<string, number[]>()
  private max: number
  private janela: number
  constructor(max: number, janelaMs: number) {
    this.max = max
    this.janela = janelaMs
  }
  passou(chave: string, agora = Date.now()) {
    const recentes = (this.usos.get(chave) ?? []).filter((t) => agora - t < this.janela)
    if (recentes.length >= this.max) {
      this.usos.set(chave, recentes)
      return false
    }
    recentes.push(agora)
    this.usos.set(chave, recentes)
    if (this.usos.size > 5000) for (const [k, v] of this.usos) if (agora - v.at(-1)! > this.janela) this.usos.delete(k)
    return true
  }
  limpar(chave: string) {
    this.usos.delete(chave)
  }
}
