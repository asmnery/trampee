// Monta os vídeos e as fotos de demonstração com cenas reais do Coverr, seguindo demo/roteiros.json.
// Uso: node scripts/videos-reais.mjs [slug ou perfil ...]   (sem nada: monta tudo e refaz os créditos)
import { execFile } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { promisify } from 'node:util'

const rodar = promisify(execFile)
const raiz = resolve(import.meta.dirname, '..')
const { videos, fotos, cenas } = JSON.parse(readFileSync(`${raiz}/demo/roteiros.json`, 'utf8'))
const so = process.argv.slice(2)
const quer = (n) => !so.length || so.includes(n)
const fonte = (c) => `https://cdn.coverr.co/videos/${c}/1080p.mp4`
const ff = (a) => rodar('ffmpeg', ['-nostdin', '-y', '-v', 'error', ...a], { maxBuffer: 1e7 })
for (const p of ['videos', 'fotos']) mkdirSync(`${raiz}/demo/${p}`, { recursive: true })

// Cada corte é [cena, início, duração, centro do quadro de 0 a 1]. O enquadramento vira 9:16.
async function montar(nome, { gama, cortes }) {
  const saida = `${raiz}/demo/videos/${nome}`
  const entradas = cortes.flatMap(([c, ini, dur]) => ['-ss', String(ini), '-t', String(dur), '-i', fonte(c)])
  const filtros = cortes.map(([, , , x], i) => `[${i}:v]fps=30,scale=-2:1280,crop=720:1280:'max(0,min(iw-720,iw*${x}-360))':0,eq=contrast=1.07:saturation=1.2:gamma=${gama},setsar=1,format=yuv420p[v${i}]`)
  await ff([...entradas, '-filter_complex', `${filtros.join(';')};${cortes.map((_, i) => `[v${i}]`).join('')}concat=n=${cortes.length}:v=1:a=0[v]`, '-map', '[v]', '-an', '-map_metadata', '-1',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '26', '-maxrate', '1700k', '-bufsize', '3400k', '-g', '60', '-movflags', '+faststart', `${saida}.mp4`])
  await ff(['-ss', '0.6', '-i', `${saida}.mp4`, '-frames:v', '1', '-q:v', '4', `${saida}.jpg`])
}

// Cada foto é [cena, instante, centro x, centro y, altura do recorte], em 3:4.
const retratar = (nome, [c, t, x, y, h]) => ff(['-ss', String(t), '-i', fonte(c), '-frames:v', '1', '-vf',
  `scale=-2:1080,crop=${Math.round(h * 810)}:${Math.round(h * 1080)}:'max(0,min(iw-ow,iw*${x}-ow/2))':'max(0,min(ih-oh,ih*${y}-oh/2))',scale=720:960:flags=lanczos,eq=contrast=1.05:saturation=1.15:gamma=1.15`,
  '-q:v', '4', `${raiz}/demo/fotos/${nome}.jpg`])

const fila = [
  ...Object.entries(videos).filter(([n]) => quer(n)).map(([n, v]) => [n, () => montar(n, v)]),
  ...Object.entries(fotos).filter(([n]) => quer(n)).map(([n, f]) => [n, () => retratar(n, f)]),
]
const total = fila.length
let falhas = 0
await Promise.all([0, 1, 2, 3].map(async () => {
  for (let t; (t = fila.shift());) await t[1]().then(() => console.log('ok', t[0]), (e) => { falhas++; console.error('falhou', t[0], String(e.stderr ?? e).slice(0, 300)) })
}))
console.log(`${total - falhas} de ${total} prontos`)

if (!so.length) writeFileSync(resolve(raiz, '../CREDITOS.md'), `# Créditos das imagens

As cenas dos vídeos e das fotos de demonstração são de gente real e vêm do [Coverr](https://coverr.co), que permite usar em sites e aplicativos sem custo ([licença](https://coverr.co/license)). Foram recortadas para a vertical, encurtadas e tiveram a cor ajustada. Usamos só cenas gratuitas e que o Coverr não marca como feitas por IA.

**As pessoas filmadas não têm relação com o Trampee.** Nomes, profissões, cidades, falas e vagas são inventados. Antes de abrir o app ao público, troque tudo por vídeos de usuários de verdade.

Não reaproveite estes arquivos fora do projeto como banco de vídeos: a licença do Coverr não permite revender nem redistribuir as cenas soltas.

| Cena | Página |
| --- | --- |
${Object.values(cenas).map((c) => `| ${c.titulo.replaceAll('|', '/')} | ${c.pagina} |`).join('\n')}
`)
process.exitCode = falhas ? 1 : 0
