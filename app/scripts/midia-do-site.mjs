// Gera a versão leve dos vídeos de demonstração para o site (assets/videos). Uso: node scripts/midia-do-site.mjs
import { execFile } from 'node:child_process'
import { mkdirSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import { promisify } from 'node:util'

const rodar = promisify(execFile)
const origem = resolve(import.meta.dirname, '../demo')
const site = resolve(import.meta.dirname, '../../assets')
const VIDEOS = ['lucas-player', 'ana-estagio', 'growtech-vaga', 'mel-portfolio', 'rodrigo-freela', 'felipe-rotina', 'taina-solda', 'cida-bolo',
  'jonas-quadro', 'davi-cafe', 'marli-costura', 'tamarindo-bastidor', 'rafa-codigo', 'jonas-dica', 'well-degrade']
const FOTOS = ['lucassilva.dev', 'ana.souza', 'mel.ribeiro', 'rodrigo.mkt', 'felipe.codes', 'taina.solda', 'cida.moraes', 'jonas.eletrica', 'davi.barista', 'marli.costura', 'rafa.kimura', 'well.naregua']

for (const p of ['videos', 'fotos']) mkdirSync(`${site}/${p}`, { recursive: true })
let total = 0
const fila = [
  ...VIDEOS.map((v) => async () => {
    await rodar('ffmpeg', ['-y', '-v', 'error', '-i', `${origem}/videos/${v}.mp4`, '-an', '-vf', 'scale=480:-2:flags=lanczos', '-c:v', 'libx264', '-preset', 'slow', '-crf', '27',
      '-maxrate', '700k', '-bufsize', '1400k', '-g', '48', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', `${site}/videos/${v}.mp4`])
    await rodar('ffmpeg', ['-y', '-v', 'error', '-i', `${origem}/videos/${v}.jpg`, '-vf', 'scale=480:-2:flags=lanczos', '-c:v', 'libwebp', '-quality', '78', `${site}/videos/${v}.webp`])
    total += statSync(`${site}/videos/${v}.mp4`).size
  }),
  ...FOTOS.map((f) => () => rodar('ffmpeg', ['-y', '-v', 'error', '-i', `${origem}/fotos/${f}.jpg`, '-vf', "crop=iw:iw:0:ih*0.08,scale=160:160:flags=lanczos", '-c:v', 'libwebp', '-quality', '80', `${site}/fotos/${f}.webp`])),
]
await Promise.all([0, 1, 2].map(async () => { for (let t; (t = fila.shift());) await t() }))
console.log(`${VIDEOS.length} vídeos, ${(total / 1e6).toFixed(1)} MB`)
