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

## Divergências que continuam (não corrigidas neste lote)

1. **Workers Builds/CI desconhecido:** não foi confirmado se merge na
   `main` dispara build/deploy automático. Por isso este PR é draft e
   sem merge.
2. **Equivalência de código ainda depende do PR #2**
   (`sync/vivo-v7`): este lote só declara a configuração; não publicar
   do repo antes de equivalência completa de código e configuração.
3. **Licença pendente:** o `package.json` declara MIT, mas não há
   arquivo `LICENSE` na raiz. Nenhum `LICENSE` foi criado aqui; é
   decisão do dono.
4. Configurações sem chave equivalente necessária no wrangler (ex.:
   `usage_model` padrão, placement vazio, tags vazias) não foram
   inventadas no arquivo.

## Checklist pré-merge (ordem)

- [ ] PR #2 (`sync/vivo-v7`) revisado e mergeado antes deste lote.
- [ ] Workers Builds/CI confirmado: saber se merge publica sozinho.
- [ ] Decisão de licença registrada pelo dono (MIT no `package.json`
      sem `LICENSE` na raiz).
- [ ] PR #1 (README) revisado conforme a ordem de merge.
- [ ] Só então mergear este lote; nenhum deploy feito até aqui.

## Rollback

Fechar o PR sem merge e apagar a branch `fix/wrangler-vivo-v7`. Nada foi
publicado no Worker por este lote; o vivo segue na v7.
