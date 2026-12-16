# Icons Pro API & SDK

[![CI](https://github.com/clepta2/icons-pro/actions/workflows/ci.yml/badge.svg)](https://github.com/clepta2/icons-pro/actions/workflows/ci.yml)
[![JavaScript](https://img.shields.io/badge/JavaScript-ESM-F7DF1E.svg)](https://developer.mozilla.org/docs/Web/JavaScript)
[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers-F38020.svg)](https://workers.cloudflare.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Version](https://img.shields.io/badge/version-1.0.0-informational.svg)](package.json)

API pública e somente leitura de **logos e ícones SVG de marcas**, com busca
por nome, metadados e entrega do vetor com cor personalizável, rodando em
Cloudflare Workers. O catálogo publicado informa **3.470 ícones** no endpoint
de saúde. O mesmo Worker também expõe catálogos auxiliares de fontes,
símbolos/entidades HTML e emojis.

## Estado publicado

- Host vivo: <https://icons-pro-api.maputo2.workers.dev>
- Saúde: `GET /health` responde `200` com `ok: true`, versão `1.0.0` e o
  total de ícones do catálogo.
- **Sem chave obrigatória.** A proteção é antiabuso por cota de IP (abaixo);
  enviar uma chave qualquer **não** eleva plano nem cota.
- Somente leitura: `GET`, `HEAD` e `OPTIONS`; outros métodos retornam `405`
  com `Allow: GET, HEAD, OPTIONS`.
- Ícone desconhecido retorna `404` (sem imagem substituta).
- Respostas cacheáveis usam `ETag`; requisição condicional com
  `If-None-Match` pode retornar `304`.
- O `worker.js` e o `wrangler.toml` deste repositório estão sincronizados
  com a lógica antiabuso/cache e a configuração do Worker vivo v7
  (detalhes em `docs/sync-vivo-v7.md` e `docs/wrangler-vivo-v7.md`).
  Publicar continua sendo decisão do dono; nenhum deploy é automático
  a partir deste README.

## Uso rápido (sem instalar nada)

```bash
# Saúde da API
curl https://icons-pro-api.maputo2.workers.dev/health

# Buscar marcas pelo nome (limit: 1–200, padrão 50)
curl "https://icons-pro-api.maputo2.workers.dev/api/icons/search?q=github&limit=10"

# Metadados de um ícone (aceita name, slug ou q)
curl "https://icons-pro-api.maputo2.workers.dev/api/icons/info?name=github"

# SVG com a cor oficial da marca
curl https://icons-pro-api.maputo2.workers.dev/api/icons/github.svg

# SVG com cor personalizada (hex sem "#"; "c" é alias de "color")
curl "https://icons-pro-api.maputo2.workers.dev/api/icons/whatsapp.svg?color=10b981"
```

Em HTML, basta apontar a imagem para a rota do SVG:

```html
<img src="https://icons-pro-api.maputo2.workers.dev/api/icons/docker.svg?color=2496ED"
     width="32" height="32" alt="Docker" />
```

## Rotas

| Rota | Descrição |
| --- | --- |
| `GET /` | Página inicial no navegador; JSON de status para clientes de API |
| `GET /health`, `GET /status`, `GET /api/status` | Saúde, versão e total de ícones |
| `GET /api/icons/search?q={termo}&limit={1-200}` | Busca de marcas (alias: `GET /search`) |
| `GET /api/icons/info?name={slug}` | Metadados: título, slug, cor oficial, aliases e URL do SVG (alias: `GET /info`; aceita `slug` ou `q`) |
| `GET /api/icons/{slug}.svg?color={hex}` | SVG do ícone; parâmetros opcionais `color`/`c`, `theme`/`t` e `bg` |
| `GET /api/fonts`, `GET /api/fonts/list` | Catálogo de fontes (alias: `GET /fonts`) |
| `GET /api/fonts/css/{id}` | CSS `@font-face` gerado para a fonte (alias: `/fonts/css/{id}`) |
| `GET /api/simbolos?q={termo}&categoria={cat}` | Símbolos, moedas e entidades HTML (alias: `GET /simbolos`; busca em `/api/simbolos/busca?q=`) |
| `GET /api/emojis?q={termo}&grupo={grupo}&page={n}&perPage={1-500}` | Emojis paginados (alias: `GET /emojis`; busca em `/api/emojis/busca?q=&limit=`) |

Observações honestas:

- As rotas de download de arquivo de fonte (`/api/fonts/download/{nome}` e
  `/api/fonts/{arquivo}.woff2`) existem no código, mas dependem de arquivo
  local ou de um bucket R2 que **não** está ligado no host publicado
  (`storageR2: false` no `/health`, sem binding R2 no `wrangler.toml`).
  Não conte com download de fonte no host vivo hoje.
- Rota inexistente retorna `404` com a lista de endpoints principais.
- URL acima de 2048 caracteres retorna `414`; parâmetro acima de 128
  caracteres retorna `400`.

## Limites antiabuso

- **60 requisições por minuto** e **500 por dia**, por IP.
- Não existe chave obrigatória nem plano elevado por chave: qualquer chave
  enviada é ignorada para fins de cota.
- Ao estourar a cota, a API responde `429` com `Retry-After`; respeite esse
  tempo em vez de repetir em rajada.
- Cache ajuda: reutilize as respostas e envie `If-None-Match` com o `ETag`
  recebido para receber `304` quando nada mudou.
- Limite conhecido: a contagem é feita em memória na borda, então ela é uma
  proteção antiabuso, não uma garantia contábil exata de cota.

## SDK neste repositório

`icons-pro.js` é um SDK JavaScript (módulos ES, sem dependências) com
`health`, `buscar`, `getInfo` e `getIconUrl`. O host padrão já é o Worker
publicado e não existe chave: nada precisa ser configurado para usar.
Detalhes e tipos em `docs/sdk.md` e `types/index.d.ts`.

```javascript
import { IconsPro } from './icons-pro.js';

const saude = await IconsPro.health();
const busca = await IconsPro.buscar('github', { limit: 10 });
console.log(busca.resultados);

const url = IconsPro.getIconUrl('docker', { color: '2496ED' });
console.log(url);
```

## Stack e estrutura

- **Linguagem:** JavaScript (módulos ES), sem dependências declaradas no
  `package.json`.
- **Runtime:** Cloudflare Worker (`worker.js`, configurado em
  `wrangler.toml` com o nome `icons-pro-api`).
- **Catálogos no código:** `catalog.js` (ícones), `top-paths.js` (vetores),
  `fonts-catalog.js`, `symbols-catalog.js` e `emojis-catalog.js`.
- **Testes do repo:** `npm test` roda `node test.js`.

## Testes

```bash
npm test
```

## Licença

Licença **MIT** © 2026 Clepta Tech — veja o arquivo [`LICENSE`](LICENSE).
Logos e marcas entregues pela API pertencem aos respectivos donos.
