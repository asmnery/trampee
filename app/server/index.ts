import { serve } from '@hono/node-server'
import { networkInterfaces } from 'node:os'
import { resolve } from 'node:path'
import { criarApp } from './app.ts'
import { Banco } from './banco.ts'
import { Midia } from './midia.ts'
import { prepararDemo } from './semente.ts'

const raiz = resolve(import.meta.dirname, '..')
const porta = Number(process.env.PORTA ?? 4949)
// Por padrão só este computador acessa. "npm run celular" libera a rede de casa.
const endereco = process.env.ENDERECO ?? '127.0.0.1'
const demo = (process.env.TRAMPEE_DEMO ?? (process.env.NODE_ENV === 'production' ? '0' : '1')) === '1'
const dados = resolve(process.env.TRAMPEE_DADOS ?? `${raiz}/dados`)

const banco = new Banco(`${dados}/trampee.db`)
const midia = new Midia(dados, `${raiz}/demo`)
await midia.preparar()
if (demo) await prepararDemo(banco, `${dados}/antes-da-troca-${Date.now()}.db`)

// Conversão interrompida por desligamento não volta sozinha: marca o erro em vez de girar para sempre.
banco.rodar(`update envios set status = 'erro', erro = 'servidor reiniciou' where status = 'processando'`)
banco.rodar('delete from sessoes where expira_em < ?', Date.now())
for (const e of banco.todos('select e.* from envios e left join posts p on p.envio_id = e.id where p.id is null and e.criado_em < ?', Date.now() - 86_400_000)) {
  await midia.apagar(e.video, e.poster)
  banco.rodar('delete from envios where id = ?', e.id)
}

const { app } = criarApp({ banco, midia, demo, site: `${raiz}/dist`, pagina: resolve(raiz, '..') })
const servidor = serve({ fetch: app.fetch, port: porta, hostname: endereco }, () => {
  console.log(`\n  Trampee no ar\n  Site: http://localhost:${porta}\n  App:  http://localhost:${porta}/app`)
  if (endereco === '0.0.0.0') for (const placa of Object.values(networkInterfaces()).flat())
    if (placa?.family === 'IPv4' && !placa.internal) console.log(`  No celular:   http://${placa.address}:${porta}`)
  console.log('')
})
midia.temConversor().then((tem) => { if (!tem) console.warn('  Aviso: ffmpeg não encontrado. O app abre, mas não aceita vídeo novo.\n') })

for (const sinal of ['SIGINT', 'SIGTERM'] as const) process.on(sinal, () => {
  servidor.close()
  banco.fechar()
  process.exit(0)
})
