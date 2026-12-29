![Página inicial do Trampee: Mostre o que você faz](assets/og-cover.jpg)

# Trampee

Rede social de trabalho em vídeo curto: a pessoa mostra o que sabe fazer, a empresa mostra a vaga com o salário na tela.

| No computador | No celular |
| --- | --- |
| <img src="docs/fotos/computador.jpg" alt="Feed no computador, com o vídeo no meio e os comentários ao lado" width="640"> | <img src="docs/fotos/celular.jpg" alt="Feed no celular, com o vídeo de uma soldadora" width="190"> |

## O que já tem

- **Feed em vídeo:** a tela pega a cor de quem está em cena.
- **Tenho interesse:** segure o botão para enviar. Se os dois lados quiserem, dá match e a conversa abre.
- **Vagas:** só entram com o salário na tela.
- **Gravação:** a pessoa grava e publica pelo próprio app.
- **Painel da empresa:** mostra os candidatos em vídeo.

## Como está dividido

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

## Como a gente trabalha

- Um commit para cada alteração, no padrão [Conventional Commits](https://www.conventionalcommits.org/pt-br/v1.0.0/): `tipo(parte): o que mudou`.
  - `feat` recurso novo, `fix` conserto, `style` só visual, `docs` documentação, `test` testes, `refactor` e `chore` arrumação interna
  - Exemplo: `feat(vagas): permite ordenar por salário`
- Versões seguem o [SemVer](https://semver.org/lang/pt-BR/) e ganham uma tag (`v0.2.0`). Cada tag é um ponto de volta seguro.
- Antes de enviar, dentro de `app`: `npm run teste` e `npm run tipos`.
- O que falta para abrir ao público está no [LEIA-ME do aplicativo](app/LEIA-ME.md).
