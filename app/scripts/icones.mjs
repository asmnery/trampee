// Gera os PNGs do ícone a partir do SVG, usando o Chrome instalado.
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync, mkdtempSync, copyFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
const chrome = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync)
if (!chrome) throw new Error('Chrome ou Edge não encontrado')
const publico = resolve(import.meta.dirname, '../web/public')
const pasta = mkdtempSync(join(tmpdir(), 'trampee-'))
const svg = readFileSync(`${publico}/icone.svg`, 'utf8')
for (const lado of [192, 512]) {
  const html = join(pasta, `${lado}.html`)
  writeFileSync(html, `<style>*{margin:0}svg{display:block;width:${lado}px;height:${lado}px}</style>${svg}`)
  const png = join(pasta, `${lado}.png`)
  execFileSync(chrome, ['--headless=new', '--disable-gpu', '--hide-scrollbars', `--user-data-dir=${join(pasta, 'perfil')}`, `--window-size=${lado},${lado}`, `--screenshot=${png}`, pathToFileURL(html).href], { stdio: 'ignore' })
  copyFileSync(png, `${publico}/icone-${lado}.png`)
  console.log(`icone-${lado}.png`)
}
