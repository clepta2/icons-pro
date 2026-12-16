# Wrangler equivalente ao Worker vivo v7

Registro da equivalência entre o `wrangler.toml` deste repositório e o
Worker publicado. Este lote **não publica nada**: sem merge, sem deploy e
sem alteração no Worker vivo, DNS, rotas ou secrets.

## Vivo conferido (somente leitura, 2026-12-15)

- Worker `icons-pro-api` no host `icons-pro-api.maputo2.workers.dev`,
  versão 7 (`a1e9f288-9a51-4657-b4a5-c7cf7f02e00b`), deployment
  `eb27c339-38d9-47cf-8c9b-da34d7dbf4b1` com 100% do tráfego.
- `compatibility_date` `2026-10-01`, sem compatibility flags, handler
  `fetch`, sem cron/schedules, subdomain `workers.dev` ligado e preview
  URLs ligadas.
- Bindings vivos: somente 5 `plain_text` — `API_VERSION`, `DOCS_URL`,
  `ENVIRONMENT`, `GITHUB_REPO` e `SERVICE_NAME`. Sem KV, R2, D1, Durable
  Object, queue, service binding ou secret ligado
  (`storageR2: false` e `totalIcones: 3470` no health conhecido).
- Observability viva: ligada, `head_sampling_rate` 1 e
  `redact_query_string: true`; logs ligados, persistidos, com invocation
  logs e sampling 1; traces desligados, persistidos e sampling 1.
  Logpush desligado e sem tail consumers.

## O que muda no `wrangler.toml`

- Declara a observability viva completa, incluindo
  `redact_query_string = true`, logs e traces. Antes só havia
  `[observability] enabled = true`, e um deploy pelo repo poderia
  derrubar o redact.
- Declara `preview_urls = true`, igual ao vivo.
- Remove o bloco R2 comentado: não há binding R2 no vivo, e redeclarar
  R2 (mesmo comentado, como convite a ligar) pode quebrar um deploy
  futuro. Nenhum bucket foi criado ou ligado neste lote.
- `[vars]`, `name`, `main`, `compatibility_date` e `workers_dev` já
  batiam com o vivo e foram mantidos sem alteração de valor.

## Notas

- Consolidado sobre a main pós-#6 junto com o sync do Worker vivo,
  o SDK/docs/types e o README detalhado (substitui os PRs #1–#4).
- Licença MIT com `LICENSE` na raiz (PR #6). Nenhum deploy é feito
  por este lote; publicar do repo continua sendo decisão do dono,
  após conferir equivalência completa de código e configuração.

## Rollback

Fechar o PR consolidado sem merge. Nada foi publicado no Worker por
este lote; o vivo segue na v7.
