# Icons Pro API

API pública e somente leitura de **logos e ícones SVG de marcas**, com busca
por nome, metadados e entrega do vetor com cor personalizável. O catálogo
publicado informa **3.470 ícones** no endpoint de saúde. O mesmo Worker também
expõe catálogos auxiliares de fontes, símbolos/entidades HTML e emojis.

## Estado publicado

- Host vivo: <https://icons-pro-api.maputo2.workers.dev>
- Saúde: `GET /health` responde `200` com `ok: true`, versão `1.0.0` e o
  total de ícones do catálogo.
- **Sem chave obrigatória.** A proteção é antiabuso por cota de IP (abaixo);
  enviar uma chave qualquer **não** eleva plano nem cota.
- Somente leitura: `GET`, `HEAD` e `OPTIONS`; outros métodos retornam `405`.
- Ícone desconhecido retorna `404` (sem imagem substituta).
- Respostas cacheáveis usam `ETag`; requisição condicional com
  `If-None-Match` pode retornar `304`.

> ⚠️ **Código do repo × código publicado:** o `worker.js` deste repositório
> ainda é a versão anterior à publicação antiabuso descrita acima. Não faça
> deploy do `worker.js` atual por cima do host vivo sem antes sincronizar e
> revisar essa diferença.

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
  (`storageR2: false` no `/health` e binding comentado no `wrangler.toml`).
  Não conte com download de fonte no host vivo hoje.
- Rota inexistente retorna `404` com a lista de endpoints principais.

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

`icons-pro.js` é um SDK JavaScript (módulos ES) com `buscar`, `getInfo` e
`getIconUrl`. Configure o host publicado antes de usar:

```javascript
import { IconsPro } from './icons-pro.js';

IconsPro.configure({ baseUrl: 'https://icons-pro-api.maputo2.workers.dev' });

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
- **Deploy:** `npm run deploy` roda `wrangler deploy` — mas veja o aviso
  acima sobre a diferença entre o código do repo e o publicado antes de
  qualquer deploy.

## Licença

O `package.json` declara `"license": "MIT"`, mas **não há arquivo `LICENSE`
na raiz deste repositório**. Até o dono confirmar a licença e adicionar o
arquivo correspondente, este README não concede nem confirma direito de uso,
cópia ou redistribuição do código e dos catálogos. As marcas e logos
entregues pela API pertencem aos respectivos donos.
