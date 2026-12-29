import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const api = `http://127.0.0.1:${process.env.PORTA ?? 4949}`
export default defineConfig({
  root: 'web',
  base: '/app/',
  publicDir: 'public',
  plugins: [react()],
  build: { outDir: '../dist', emptyOutDir: true, target: 'es2022' },
  server: { fs: { allow: ["../.."] }, port: 5185, strictPort: true, proxy: { '/api': { target: api }, '/midia': { target: api } } },
})
