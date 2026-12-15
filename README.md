# Icons Pro API & SDK

[![CI](https://github.com/clepta2/icons-pro/actions/workflows/ci.yml/badge.svg)](https://github.com/clepta2/icons-pro/actions/workflows/ci.yml)
[![JavaScript](https://img.shields.io/badge/JavaScript-ESM-F7DF1E.svg)](https://developer.mozilla.org/docs/Web/JavaScript)
[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers-F38020.svg)](https://workers.cloudflare.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Version](https://img.shields.io/badge/version-1.0.0-informational.svg)](package.json)

API e SDK de **logos de marcas e ícones SVG** rodando em Cloudflare Workers, com busca por nome, cor dinâmica e tema claro/escuro. Leitura pública **sem chave obrigatória**, com limite por IP e cache para proteger a cota. Escrita não é aceita (`405`).

Base atual: `https://icons-pro-api.maputo2.workers.dev`

## Uso rápido

```html
<img src="https://icons-pro-api.maputo2.workers.dev/api/icons/whatsapp.svg?color=10b981" width="32" height="32" alt="WhatsApp" />
```

```javascript
import { IconsPro } from 'icons-pro';

const busca = await IconsPro.buscar('github');
console.log(busca.resultados);

const url = IconsPro.getIconUrl('docker', { color: '2496ED' });
console.log(url);
```

## Rotas de leitura

- `GET /health` — estado e total do catálogo
- `GET /api/icons/search?q=whatsapp` — busca por nome
- `GET /api/icons/info?name=whatsapp` — metadados
- `GET /api/icons/{slug}.svg` — SVG, aceita `color`, `theme` e `bg`

## Uso no OZPro

No OZPro ela entra só onde **marca** faz sentido (ex.: gateways de pagamento), sempre com o nome em texto como fallback: se a API cair, a tela continua legível. Ícone de interface (menu, botão, ação) continua local, sem depender desta API.

## Testes

```bash
npm test
```

Licença **MIT** © 2026 Clepta Tech. Logos e marcas pertencem aos respectivos donos.
