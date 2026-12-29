# Trampee: o aplicativo

Rede de trabalho em vídeo curto. O site de apresentação fica na pasta de cima (`index.html`); o aplicativo fica aqui.

## Ligar

Dê dois cliques em `Iniciar.bat`. O site abre em http://localhost:4949 e o aplicativo em http://localhost:4949/app/.

Precisa do [Node.js](https://nodejs.org) 22.18 ou mais novo. Os vídeos enviados são convertidos com o FFmpeg.

| Comando | Para quê |
| --- | --- |
| `npm run iniciar` | Monta e liga |
| `npm run dev` | Liga recarregando a cada mudança |
| `npm run celular` | Liga também para os aparelhos da mesma rede Wi-Fi |
| `npm run teste` | Roda os testes |
| `npm run tipos` | Confere os tipos |

## Pastas

- `web`: as telas (React)
- `server`: a API e o banco (Hono e SQLite, em `dados/`)
- `shared`: o que os dois lados usam (categorias, cores, formatos)
- `demo`: vídeos e fotos dos perfis de exemplo, montados por `scripts/videos-reais.mjs` a partir de `demo/roteiros.json`

Variáveis: `PORTA` (4949), `TRAMPEE_DADOS` (pasta do banco e dos vídeos), `TRAMPEE_DEMO=0` (desliga os perfis de exemplo e a entrada sem senha).

## Visual

A tela é um pano elástico da cor de quem está em cena. A física fica em `../assets/cama.js` e serve ao site e ao aplicativo. O nome do app fica em `shared/marca.ts`; o site e o `app.webmanifest` têm o nome escrito à parte.

## Falta para abrir ao público

- Hospedagem com servidor e disco. O Vercel serve o site, mas não este servidor.
- Confirmação de e-mail e recuperação de senha
- Verificação de CNPJ das empresas
- Alguém para analisar denúncias
- Termos de Uso, Política de Privacidade e registro da marca
