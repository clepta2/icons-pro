# SDK JavaScript (`icons-pro.js`)

Cliente somente leitura da Icons Pro API, em módulos ES, sem dependências.
O host padrão já é o Worker Cloudflare publicado
(`https://icons-pro-api.maputo2.workers.dev`); não é preciso configurar
nada para usar, e **não existe chave**: o SDK nunca envia chave em header
nem em query, e nenhuma chave eleva cota ou plano. A proteção da API é
antiabuso por IP (60 req/min e 500/dia); em `429`, respeite o
`Retry-After` (o SDK devolve `retryAfter` no objeto de erro).

```javascript
import { IconsPro } from './icons-pro.js';

// Saúde da API (GET /health)
const saude = await IconsPro.health();

// Busca de marcas (GET /api/icons/search?q=...&limit=1-200)
const busca = await IconsPro.buscar('github', { limit: 10 });
console.log(busca.resultados);

// Metadados de um ícone (GET /api/icons/info?name=...)
const info = await IconsPro.getInfo('github');

// URL do SVG (GET /api/icons/{slug}.svg?color=&bg=&theme=)
const url = IconsPro.getIconUrl('docker', { color: '2496ED' });
```

## Override de host

Só para ambiente próprio/testes; o padrão é o host publicado:

```javascript
IconsPro.configure({ baseUrl: 'https://icons-pro-api.maputo2.workers.dev' });
IconsPro.reset(); // volta ao padrão
```

## Erros

Métodos de rede não lançam por erro HTTP/rede: devolvem
`{ ok: false, status }` (`status: 0` para erro de rede/ambiente;
`buscar` inclui `resultados: []`). `configure` lança `TypeError` se
`baseUrl` não for uma URL http(s) válida.

## Pendências antes do merge

- Merge só após o sync do Worker vivo (#2), o wrangler vivo (#3) e o
  README (#1) ajustado à ordem de merge.
- Confirmar Workers Builds/CI: se merge publica sozinho, ainda é
  desconhecido. Nenhum deploy foi feito por este lote.
- Decisão de licença do dono: `package.json` declara MIT sem `LICENSE`
  na raiz; este lote não cria nem altera licença.

Rollback: fechar o PR sem merge e apagar a branch `fix/sdk-icons-pro`.
