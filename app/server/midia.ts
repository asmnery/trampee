import { spawn } from 'node:child_process'
import { createReadStream, createWriteStream } from 'node:fs'
import { mkdir, open, rm, stat } from 'node:fs/promises'
import { extname, join, resolve, sep } from 'node:path'
import { Readable, Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { randomUUID } from 'node:crypto'
import { DURACAO_MAXIMA } from '../shared/dominio.ts'

const TIPOS: Record<string, string> = {
  '.mp4': 'video/mp4', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp',
}

export class GrandeDemais extends Error {}
export class ArquivoInvalido extends Error {}

function executar(programa: string, args: string[], limiteMs: number) {
  return new Promise<string>((ok, falha) => {
    const p = spawn(programa, args, { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
    let saida = ''
    let erro = ''
    const relogio = setTimeout(() => p.kill(), limiteMs)
    p.stdout.on('data', (d) => (saida += d))
    p.stderr.on('data', (d) => (erro = (erro + d).slice(-2000)))
    p.on('error', (e) => { clearTimeout(relogio); falha(e) })
    p.on('close', (codigo) => {
      clearTimeout(relogio)
      codigo === 0 ? ok(saida) : falha(new Error(`${programa} saiu com ${codigo}: ${erro}`))
    })
  })
}

/** Olha os primeiros bytes. O nome e o tipo que o navegador manda não provam nada. */
async function assinatura(caminho: string): Promise<'video' | 'imagem' | null> {
  const f = await open(caminho)
  try {
    const b = Buffer.alloc(16)
    await f.read(b, 0, 16, 0)
    const t = b.toString('latin1')
    if (t.slice(4, 8) === 'ftyp' && !/^(heic|heix|mif1|avif)/.test(t.slice(8, 12))) return 'video'
    if (b.readUInt32BE(0) === 0x1a45dfa3) return 'video'
    if (t.startsWith('RIFF') && t.slice(8, 12) === 'AVI ') return 'video'
    if (b.readUInt32BE(0) === 0x89504e47) return 'imagem'
    if (b[0] === 0xff && b[1] === 0xd8) return 'imagem'
    if (t.startsWith('RIFF') && t.slice(8, 12) === 'WEBP') return 'imagem'
    return null
  } finally {
    await f.close()
  }
}

export class Midia {
  readonly pastaEnvios: string
  readonly pastaTemp: string
  readonly pastaDemo: string
  private fila: (() => Promise<void>)[] = []
  private rodando = 0

  constructor(dados: string, demo: string) {
    this.pastaEnvios = resolve(dados, 'midia')
    this.pastaTemp = resolve(dados, 'temp')
    this.pastaDemo = resolve(demo)
  }

  async preparar() {
    await mkdir(this.pastaEnvios, { recursive: true })
    await rm(this.pastaTemp, { recursive: true, force: true })
    await mkdir(this.pastaTemp, { recursive: true })
  }

  async temConversor() {
    return executar('ffmpeg', ['-version'], 8000).then(() => true, () => false)
  }

  async receber(corpo: ReadableStream<Uint8Array>, maximo: number, esperado: 'video' | 'imagem') {
    const caminho = join(this.pastaTemp, randomUUID())
    let total = 0
    const medidor = new Transform({
      transform(parte, _c, pronto) {
        total += parte.length
        total > maximo ? pronto(new GrandeDemais()) : pronto(null, parte)
      },
    })
    try {
      await pipeline(Readable.fromWeb(corpo as any), medidor, createWriteStream(caminho))
      if (total < 16 || (await assinatura(caminho)) !== esperado) throw new ArquivoInvalido()
      return caminho
    } catch (e) {
      await rm(caminho, { force: true })
      throw e
    }
  }

  /** Dois vídeos convertendo por vez; o resto espera. */
  enfileirar(tarefa: () => Promise<void>) {
    this.fila.push(tarefa)
    this.girar()
  }
  private girar() {
    while (this.rodando < 2 && this.fila.length) {
      const t = this.fila.shift()!
      this.rodando++
      t().finally(() => { this.rodando--; this.girar() })
    }
  }

  async converterVideo(origem: string, id: string) {
    const info = JSON.parse(await executar('ffprobe', [
      '-v', 'error', '-show_entries', 'format=duration:stream=codec_type,width,height', '-of', 'json', origem,
    ], 20_000))
    if (!info.streams?.some((s: any) => s.codec_type === 'video')) throw new ArquivoInvalido('sem imagem')
    const video = join(this.pastaEnvios, `${id}.mp4`)
    const poster = join(this.pastaEnvios, `${id}.jpg`)
    await executar('ffmpeg', [
      '-nostdin', '-y', '-v', 'error', '-i', origem, '-t', String(DURACAO_MAXIMA),
      '-map', '0:v:0', '-map', '0:a:0?', '-map_metadata', '-1',
      '-vf', 'scale=720:1280:force_original_aspect_ratio=decrease:force_divisible_by=2,setsar=1',
      '-fpsmax', '30', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '24', '-pix_fmt', 'yuv420p',
      '-c:a', 'aac', '-b:a', '128k', '-ar', '48000', '-movflags', '+faststart', video,
    ], 300_000)
    const duracao = Number(await executar('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', video], 20_000)) || 0
    await executar('ffmpeg', [
      '-nostdin', '-y', '-v', 'error', '-ss', String(Math.min(0.6, duracao / 3)), '-i', video, '-frames:v', '1', '-q:v', '4', poster,
    ], 30_000)
    const mudo = !info.streams.some((s: any) => s.codec_type === 'audio')
    return { video: `/midia/u/${id}.mp4`, poster: `/midia/u/${id}.jpg`, duracao, mudo }
  }

  async converterFoto(origem: string) {
    const nome = `${randomUUID()}.jpg`
    await executar('ffmpeg', [
      '-nostdin', '-y', '-v', 'error', '-i', origem, '-map_metadata', '-1', '-frames:v', '1',
      '-vf', 'scale=720:960:force_original_aspect_ratio=increase,crop=720:960', '-q:v', '4', join(this.pastaEnvios, nome),
    ], 30_000)
    return `/midia/u/${nome}`
  }

  /** Só apaga o que foi enviado por gente; os arquivos de demonstração ficam. */
  async apagar(...urls: (string | null | undefined)[]) {
    for (const url of urls) {
      const nome = url?.match(/^\/midia\/u\/([\w-]+\.(?:mp4|jpg))$/)?.[1]
      if (nome) await rm(join(this.pastaEnvios, nome), { force: true }).catch(() => {})
    }
  }

  async servir(url: string, faixa: string | undefined, soCabecalho: boolean): Promise<Response> {
    const m = decodeURIComponent(url).match(/^\/midia\/(u|demo)\/([\w./-]+)$/)
    const base = m?.[1] === 'u' ? this.pastaEnvios : this.pastaDemo
    const caminho = m ? resolve(base, m[2]) : ''
    const tipo = TIPOS[extname(caminho).toLowerCase()]
    if (!m || !tipo || !caminho.startsWith(base + sep)) return new Response('Não encontrado', { status: 404 })
    const info = await stat(caminho).catch(() => null)
    if (!info?.isFile()) return new Response('Não encontrado', { status: 404 })

    const cab: Record<string, string> = {
      'content-type': tipo,
      'accept-ranges': 'bytes',
      'cache-control': m[1] === 'u' ? 'public, max-age=31536000, immutable' : 'public, max-age=60',
    }
    let ini = 0
    let fim = info.size - 1
    let status = 200
    const r = faixa?.match(/^bytes=(\d*)-(\d*)$/)
    if (r && (r[1] || r[2])) {
      if (r[1]) {
        ini = Number(r[1])
        if (r[2]) fim = Math.min(fim, Number(r[2]))
      } else ini = Math.max(0, info.size - Number(r[2]))
      if (ini > fim) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${info.size}` } })
      status = 206
      cab['content-range'] = `bytes ${ini}-${fim}/${info.size}`
    }
    cab['content-length'] = String(fim - ini + 1)
    if (soCabecalho) return new Response(null, { status, headers: cab })
    return new Response(Readable.toWeb(createReadStream(caminho, { start: ini, end: fim })) as any, { status, headers: cab })
  }
}
