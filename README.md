# Trampee

Rede social de trabalho em vídeo curto: a pessoa mostra o que sabe fazer, a empresa mostra a vaga com o salário na tela.

- **Site de apresentação:** `index.html`, `styles.css`, `script.js` e `assets/`, na raiz. É estático e pode ir para o Vercel.
- **Aplicativo:** pasta [`app`](app/LEIA-ME.md), com servidor e banco próprios. O Vercel não roda essa parte.

## Rodar no computador

Precisa do [Node.js](https://nodejs.org) 22.18 ou mais novo. No Windows, dê dois cliques em `app/Iniciar.bat`. Pelo terminal:

```
cd app
npm install
npm run iniciar
```

O site abre em http://localhost:4949 e o aplicativo em http://localhost:4949/app/. Para entrar, escolha um dos perfis de exemplo; não tem senha.

As pessoas, empresas e vagas de exemplo são inventadas.
