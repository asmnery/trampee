![Página inicial do Trampee: Mostre o que você faz](assets/og-cover.jpg)

# Trampee

Rede social de trabalho em vídeo curto: a pessoa mostra o que sabe fazer, a empresa mostra a vaga com o salário na tela.

| No computador | No celular |
| --- | --- |
| <img src="docs/fotos/computador.jpg" alt="Feed no computador, com o vídeo no meio e a pessoa ao lado" width="640"> | <img src="docs/fotos/celular.jpg" alt="Feed no celular, com o vídeo de uma confeiteira" width="190"> |

## O que já tem

- **Feed em vídeo:** a tela pega a cor de quem está em cena.
- **Manda bem:** quem já viu a pessoa trabalhar confirma a habilidade, ali do lado do vídeo.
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

Os perfis, as empresas e as vagas de exemplo são inventados. As cenas são do banco de vídeos Coverr, e quem aparece nelas não tem relação com o Trampee. A lista está em [CREDITOS.md](CREDITOS.md).

## Logo

<img src="docs/logo/5-tezinho-icone.svg" alt="Tezinho, a logo do Trampee: um t minúsculo com alguém pulando na ponta da trave" width="96">

A logo é o **Tezinho**: um "t" em que a trave é a cama elástica, com alguém pulando na ponta. O SVG está em [`docs/logo/5-tezinho.svg`](docs/logo/5-tezinho.svg), e as outras ideias ficam guardadas na mesma pasta.

## Como a gente trabalha

- Um commit para cada alteração, no padrão [Conventional Commits](https://www.conventionalcommits.org/pt-br/v1.0.0/): `tipo(parte): o que mudou`.
  - `feat` recurso novo, `fix` conserto, `style` só visual, `docs` documentação, `test` testes, `refactor` e `chore` arrumação interna
  - Exemplo: `feat(vagas): permite ordenar por salário`
- Versões seguem o [SemVer](https://semver.org/lang/pt-BR/) e ganham uma tag (`v0.2.0`). Cada tag é um ponto de volta seguro.
- Antes de enviar, dentro de `app`: `npm run teste` e `npm run tipos`.
- O que falta para abrir ao público está no [LEIA-ME do aplicativo](app/LEIA-ME.md).
