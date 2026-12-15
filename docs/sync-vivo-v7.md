# Sincronização com o Worker vivo v7 (antiabuso)

Registro da sincronização do `worker.js` deste repositório com a versão
publicada no host `icons-pro-api.maputo2.workers.dev`. Este documento não
publica nada: é só o registro das divergências para revisão.

## Versão viva conferida (somente leitura)

- Worker `icons-pro-api`, versão 7
  (`a1e9f288-9a51-4657-b4a5-c7cf7f02e00b`), deployment
  `eb27c339-38d9-47cf-8c9b-da34d7dbf4b1` com 100% do tráfego.
- `compatibility_date` 2026-10-01, handler `fetch`.
- Bindings vivos, só `plain_text`: `API_VERSION`, `DOCS_URL`,
  `ENVIRONMENT`, `GITHUB_REPO`, `SERVICE_NAME`. Sem KV, D1, R2 ou secret
  ligado (`storageR2: false` no health; `totalIcones: 3470`).
- Observability ligada com `redact_query_string: true`.

## O que foi reaplicado no `worker.js` do repo

O código vivo é um bundle (catálogos embutidos, ~1,66 MB). Ele **não** foi
commitado: o bundle e os dados continuam fora deste lote. O que entrou no
`worker.js` fonte (preservando header/licença, imports e estrutura) foi a
lógica antiabuso da v7:

- Sem chave obrigatória e chave enviada não eleva cota: todos no plano
  free (60 req/min, 500/dia) por `cf-connecting-ip`; chave em header ou
  query é ignorada e o CORS não libera mais `Authorization`/`x-api-key`.
- Somente leitura: `GET`/`HEAD`/`OPTIONS`, outros métodos `405`;
  URL acima de 2048 caracteres `414`, parâmetro acima de 128 `400`.
- Ícone desconhecido responde `404` (sem emblema/upstream); `color`/`bg`
  e id de fonte validados; escape de aspas em títulos SVG; parâmetros
  numéricos com guarda contra `NaN`.
- Escrita em R2 (stash de SVG upstream) removida; leitura de R2 continua
  só se o binding existir. Tetos de memória: buckets de rate limit
  (10 mil) e cache de SVG em memória (500).
- Cache de borda real no wrapper: chave normalizada só com parâmetros
  permitidos (sem chave), `ETag` SHA-256 com `If-None-Match`/`304`,
  `Cache-Control` JSON 300/3600 e SVG 86400/604800 (stale-while-
  revalidate), health/status/raiz `no-store`, cópia em cache sem headers
  de rate limit/plano, `X-Content-Type-Options: nosniff`,
  `Referrer-Policy: no-referrer` e CSP `sandbox` em SVG/HTML.

Limite conhecido, igual ao vivo: o rate limit é em memória do isolate
(não distribuído), porque não há binding novo ligado.

## Divergências que continuam (não corrigidas neste lote)

1. **`wrangler.toml` × vivo:** os `[vars]` batem com os bindings vivos e
   o R2 segue comentado, mas o arquivo não declara
   `redact_query_string` nem o restante da observability viva (logs
   persistidos, traces desligados). Um deploy pelo repo pode divergir do
   vivo nesses pontos; alinhar o `wrangler.toml` é lote separado.
2. **Dados/R2 fora do repo:** catálogos e SVGs são dados do projeto e o
   bundle publicado os embute; este lote não versiona bundle, catálogo
   novo nem binário de ícone/fonte. Fontes dependem de arquivo local ou
   R2 não ligado no vivo.
3. **Workers Builds desconhecido:** não foi confirmado se merge na
   `main` dispara build/deploy automático. Por isso este PR é draft e
   sem merge; confirmar antes de mergear qualquer lote.
4. **Ordem/conflito com o PR #1 (README):** o PR #1
   (`docs/readme-icons-lote01`) e este lote partem da mesma `main` e
   mexem em arquivos diferentes (`README.md` × `worker.js` + este doc),
   sem conflito textual esperado. Se o PR #1 mergear primeiro, o aviso
   dele de "repo pré-antiabuso" fica desatualizado após este lote; se
   este mergear primeiro, o README do PR #1 já descreve o comportamento
   antiabuso e continua válido. Revisar o texto na ordem que mergear.
5. **Licença pendente:** `package.json` e o header do `worker.js`
   declaram MIT, mas não há arquivo `LICENSE` na raiz. Nenhum `LICENSE`
   foi criado aqui; é decisão do dono.
6. **Resíduos preservados do vivo:** `PLANOS_CONFIG` ainda lista planos
   pagos/master (não alcançáveis sem validação de chave) e headers
   `X-Ponte-Asset` continuam nas rotas de fonte, iguais ao publicado.
   Remover é lote separado, não sincronização.

## Rollback

Fechar o PR sem merge e apagar a branch `sync/vivo-v7`. Nada foi
publicado no Worker por este lote; o vivo segue na v7.
