// Sobe o servidor (com reinício automático) e o Vite juntos. Ctrl+C derruba os dois.
import { spawn } from 'node:child_process'
const filhos = [
  spawn(process.execPath, ['--disable-warning=ExperimentalWarning', '--watch-path=server', '--watch-path=shared', 'server/index.ts'], { stdio: 'inherit' }),
  spawn(process.execPath, ['node_modules/vite/bin/vite.js'], { stdio: 'inherit' }),
]
const parar = () => { filhos.forEach((f) => f.kill()); process.exit() }
process.on('SIGINT', parar)
process.on('SIGTERM', parar)
filhos.forEach((f) => f.on('exit', parar))
