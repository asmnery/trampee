// Abre o servidor para os aparelhos da mesma rede.
process.env.ENDERECO = '0.0.0.0'
await import('../server/index.ts')
