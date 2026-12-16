/**
 * worker.js
 * Cloudflare Worker para Icons Pro API (catalogos embutidos + KV de fontes; sem binding R2 hoje)
 * Catalogo conferido em 2026-12-15: 3.470 icones, 50 familias de fontes, 1.466 simbolos, 5.042 emojis.
 * Sem chave obrigatoria, somente leitura: cota 60/min por IP (binding, aprox. por colo)
 * + 500/dia por IP (bucket local). Sem garantia de latencia. Fontes externas
 * (simple-icons, Google Fonts) so dentro desta API, declaradas no /health.
 * 
 * @license MIT
 * @see https://github.com/clepta2/icons-pro
 */

import { ICONS_CATALOG } from './catalog.js';
import { TOP_VECTOR_PATHS } from './top-paths.js';
import { SOVEREIGN_FONTS_CATALOG } from './fonts-catalog.js';
import { SOVEREIGN_SYMBOLS_CATALOG } from './symbols-catalog.js';
import { EMOJIS_CATALOG } from './emojis-catalog.js';
import { HTML_STUDIO } from './site-assets.js';
import { FONT_META } from './fonts-meta.js';
import { UI_ICONS, uiIconSvg, uiIconsCss } from './ui-icons.js'; /* __ozUiIconsModernos20261216 */

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-api-key',
  'Access-Control-Max-Age': '86400',
  'Access-Control-Expose-Headers': 'X-Icon-Found, X-Icon-Placeholder, X-Edge-Delivery, X-Icon-Alias, X-Font-Found, X-Font-File-Available, X-Font-License, X-RateLimit-Limit, X-RateLimit-Remaining, X-RateLimit-Scope, Retry-After'
};

// Config legada de planos: so 'free' e aplicado (resolverPlanoEChave); nao ha plano pago/upgrade nesta API.
const PLANOS_CONFIG = {
  free: { nome: 'Free / Sandbox', rpm: 60, cotaDiaria: 500, prefixo: 'ico_free_' },
  starter: { nome: 'Starter', rpm: 150, cotaDiaria: 5000, prefixo: 'ico_start_' },
  pro: { nome: 'Pro', rpm: 600, cotaDiaria: 30000, prefixo: 'ico_pro_' },
  business: { nome: 'Business', rpm: 2000, cotaDiaria: 150000, prefixo: 'ico_biz_' },
  master: { nome: 'Master Admin', rpm: 5000, cotaDiaria: Infinity, prefixo: 'ico_master_' }
};

// Rate limiter em memória por isolate: Janela de Minuto (60s) e Diária (86.400s)
const minuteBuckets = new Map();
const dailyBuckets = new Map();
const WINDOW_MINUTE_MS = 60 * 1000;
const WINDOW_DAILY_MS = 86400 * 1000;

// Cache local em memória de SVGs renderizados para latência ultra-baixa (<1ms)
const svgMemoryCache = new Map();
const SVG_MEMORY_CACHE_MAX = 500;

// Cor so entra no SVG se for hex valido ou currentColor; qualquer outra
// coisa e ignorada (antes color com aspas/script era refletido cru no SVG).
function normalizarCor(cor) {
  if (!cor) return null;
  const c = String(cor).trim();
  if (c === 'currentColor') return c;
  const clean = c.replace(/^#/, '');
  return /^[0-9a-fA-F]{3,8}$/.test(clean) ? `#${clean}` : null;
}
function escapeXml(s) {
  return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

function resolverPlanoEChave(request) {
  const authHeader = request.headers.get('Authorization') || '';
  const xApiKey = request.headers.get('x-api-key') || '';
  const url = new URL(request.url);
  const queryKey = url.searchParams.get('key') || url.searchParams.get('api_key') || '';

  let token = '';
  if (authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
  } else if (xApiKey) {
    token = xApiKey.trim();
  } else if (queryKey) {
    token = queryKey.trim();
  }

  if (!token) {
    const clientIp = request.headers.get('cf-connecting-ip') || request.headers.get('x-real-ip') || 'anonymous_ip';
    return { plano: 'free', keyId: `ip_${clientIp}`, config: PLANOS_CONFIG.free, isAnonymous: true };
  }

  // Sem chave obrigatoria e sem elevacao por prefixo inventado: todo chamador
  // cai no limite gratuito por IP. Token presente nao muda plano nem limite.
  {
    const clientIp = request.headers.get('cf-connecting-ip') || request.headers.get('x-real-ip') || 'anonymous_ip';
    return { plano: 'free', keyId: `ip_${clientIp}`, config: PLANOS_CONFIG.free, isAnonymous: true };
  }

  return { plano: 'free', keyId: token, config: PLANOS_CONFIG.free, isAnonymous: false };
}

// Remaining estimado sem consumir (OPTIONS/405 e 429 do binding).
function peekRateLimit(keyId, config) {
  const now = Date.now();
  const minBucket = minuteBuckets.get(keyId);
  const dailyBucket = dailyBuckets.get(keyId);
  const minOk = minBucket && now <= minBucket.resetAt;
  const dailyOk = dailyBucket && now <= dailyBucket.resetAt;
  return {
    limit: config.rpm,
    remaining: minOk ? Math.max(0, config.rpm - minBucket.count) : config.rpm,
    resetSeconds: minOk ? Math.max(1, Math.ceil((minBucket.resetAt - now) / 1000)) : 60,
    dailyLimit: config.cotaDiaria,
    dailyRemaining: dailyOk ? Math.max(0, config.cotaDiaria - dailyBucket.count) : config.cotaDiaria,
    dailyResetSeconds: dailyOk ? Math.max(1, Math.ceil((dailyBucket.resetAt - now) / 1000)) : 86400
  };
}

function aplicarRateLimit(keyId, config) {
  const now = Date.now();

  let dailyBucket = dailyBuckets.get(keyId);
  if (!dailyBucket || now > dailyBucket.resetAt) {
    dailyBucket = { count: 0, resetAt: now + WINDOW_DAILY_MS };
    dailyBuckets.set(keyId, dailyBucket);
  }

  let minBucket = minuteBuckets.get(keyId);
  if (!minBucket || now > minBucket.resetAt) {
    minBucket = { count: 0, resetAt: now + WINDOW_MINUTE_MS };
    minuteBuckets.set(keyId, minBucket);
  }

  // Limpeza de isolates se a memória acumular muitas chaves
  if (minuteBuckets.size > 10000) {
    for (const [k, v] of minuteBuckets) {
      if (now > v.resetAt) minuteBuckets.delete(k);
    }
  }
  if (dailyBuckets.size > 10000) {
    for (const [k, v] of dailyBuckets) {
      if (now > v.resetAt) dailyBuckets.delete(k);
    }
  }

  const isMaster = config.cotaDiaria === Infinity;
  const resetMinSeconds = Math.max(1, Math.ceil((minBucket.resetAt - now) / 1000));
  const resetDailySeconds = Math.max(1, Math.ceil((dailyBucket.resetAt - now) / 1000));

  // Checagem 1: Cota Diária de 86.400s (24h)
  if (!isMaster && dailyBucket.count >= config.cotaDiaria) {
    return {
      ok: false,
      error: 'DAILY_LIMIT_EXCEEDED',
      message: `Cota diária de requisições excedida (${config.cotaDiaria} req/86400s por IP). Aguarde a janela de 24h ou use cache; nao ha plano pago/upgrade nesta API.`,
      plano: config.nome,
      limit: config.rpm,
      remaining: 0,
      resetSeconds: resetDailySeconds,
      dailyLimit: config.cotaDiaria,
      dailyRemaining: 0,
      dailyResetSeconds: resetDailySeconds
    };
  }

  // Checagem 2: Vazão por Minuto (RPM - 60s, média 1 req/s no free)
  if (minBucket.count >= config.rpm) {
    return {
      ok: false,
      error: 'RATE_LIMIT_EXCEEDED',
      message: `Limite de vazão por minuto excedido (${config.rpm}/min por IP). Aguarde o resfriamento.`,
      plano: config.nome,
      limit: config.rpm,
      remaining: 0,
      resetSeconds: resetMinSeconds,
      dailyLimit: isMaster ? 'unlimited' : config.cotaDiaria,
      dailyRemaining: isMaster ? 'unlimited' : Math.max(0, config.cotaDiaria - dailyBucket.count),
      dailyResetSeconds: resetDailySeconds
    };
  }

  minBucket.count++;
  dailyBucket.count++;

  return {
    ok: true,
    limit: config.rpm,
    remaining: Math.max(0, config.rpm - minBucket.count),
    resetSeconds: resetMinSeconds,
    dailyLimit: isMaster ? 'unlimited' : config.cotaDiaria,
    dailyRemaining: isMaster ? 'unlimited' : Math.max(0, config.cotaDiaria - dailyBucket.count),
    dailyResetSeconds: resetDailySeconds
  };
}

// ─── INDEXAÇÃO & NORMALIZAÇÃO DE CATÁLOGO (3.470 ÍCONES) ───
const normalizeStr = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();

function titleToSlug(title) {
  return String(title || '')
    .toLowerCase()
    .replace(/\+/g, 'plus')
    .replace(/\./g, 'dot')
    .replace(/&/g, 'and')
    .replace(/đ/g, 'd')
    .replace(/ħ/g, 'h')
    .replace(/ı/g, 'i')
    .replace(/ĸ/g, 'k')
    .replace(/ŀ/g, 'l')
    .replace(/ł/g, 'l')
    .replace(/ß/g, 'ss')
    .replace(/ŧ/g, 't')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

const SLUG_INDEX = new Map();
const TITLE_INDEX = new Map();
const ALIASES_INDEX = new Map();

for (const item of ICONS_CATALOG) {
  SLUG_INDEX.set(item.slug, item);
  TITLE_INDEX.set(normalizeStr(item.title), item);
  if (item.aliases && Array.isArray(item.aliases)) {
    for (const a of item.aliases) {
      const normA = normalizeStr(a);
      if (!ALIASES_INDEX.has(normA)) ALIASES_INDEX.set(normA, item);
    }
  }
}

function localizarIcone(queryOrSlug) {
  if (!queryOrSlug) return null;
  const raw = String(queryOrSlug).trim();
  const slug = titleToSlug(raw);
  const norm = normalizeStr(raw);

  // 1. Busca direta por slug do catalogo
  if (SLUG_INDEX.has(raw.toLowerCase())) return SLUG_INDEX.get(raw.toLowerCase());
  if (SLUG_INDEX.has(slug)) return SLUG_INDEX.get(slug);

  // 2. Busca direta por título
  if (TITLE_INDEX.has(norm)) return TITLE_INDEX.get(norm);

  // 3. Busca por alias exato
  if (ALIASES_INDEX.has(norm)) return ALIASES_INDEX.get(norm);
  if (ALIASES_INDEX.has(slug)) return ALIASES_INDEX.get(slug);

  // 4. Fallback: slug sem pontuações simples
  const simpleSlug = norm.replace(/[^a-z0-9]/g, '');
  if (SLUG_INDEX.has(simpleSlug)) return SLUG_INDEX.get(simpleSlug);

  return null;
}

function buscarIcones(termo, limit = 50) {
  const q = normalizeStr(termo);
  if (!q) return ICONS_CATALOG.slice(0, limit);
  const qSlug = titleToSlug(termo);

  const scored = [];
  for (const item of ICONS_CATALOG) {
    let score = 0;
    const normT = normalizeStr(item.title);
    const itemSlug = item.slug;

    if (itemSlug === q || itemSlug === qSlug) score = 100;
    else if (normT === q) score = 95;
    else if (item.aliases && item.aliases.some(a => normalizeStr(a) === q)) score = 90;
    else if (itemSlug.startsWith(q) || itemSlug.startsWith(qSlug)) score = 80;
    else if (normT.startsWith(q)) score = 75;
    else if (itemSlug.includes(q) || itemSlug.includes(qSlug)) score = 60;
    else if (normT.includes(q)) score = 55;
    else if (item.aliases && item.aliases.some(a => normalizeStr(a).includes(q))) score = 50;

    if (score > 0) {
      scored.push({ item, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map(s => s.item);
}

export function isColorDark(hex) {
  if (!hex) return false;
  const clean = String(hex).replace('#', '').trim().toLowerCase();
  if (clean === '000' || clean === '000000' || clean === '181717' || clean === '111111') return true;
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return (0.2126 * r + 0.7152 * g + 0.0722 * b) < 45;
  }
  if (clean.length === 6) {
    const r = parseInt(clean.substring(0, 2), 16);
    const g = parseInt(clean.substring(2, 4), 16);
    const b = parseInt(clean.substring(4, 6), 16);
    return (0.2126 * r + 0.7152 * g + 0.0722 * b) < 45;
  }
  return false;
}

export function isColorLight(hex) {
  if (!hex) return false;
  const clean = String(hex).replace('#', '').trim().toLowerCase();
  if (clean === 'fff' || clean === 'ffffff') return true;
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return (0.2126 * r + 0.7152 * g + 0.0722 * b) > 215;
  }
  if (clean.length === 6) {
    const r = parseInt(clean.substring(0, 2), 16);
    const g = parseInt(clean.substring(2, 4), 16);
    const b = parseInt(clean.substring(4, 6), 16);
    return (0.2126 * r + 0.7152 * g + 0.0722 * b) > 215;
  }
  return false;
}

export function aplicarCorSvg(svgText, hexColor) {
  if (!hexColor) return svgText;
  if (hexColor === 'currentColor') {
    if (/<svg[^>]*\sfill="[^"]*"/i.test(svgText)) {
      return svgText.replace(/(<svg[^>]*\sfill=")[^"]*(")/i, '$1currentColor$2');
    }
    return svgText.replace(/<svg\s/i, '<svg fill="currentColor" ');
  }
  let clean = String(hexColor).replace('#', '').trim();
  if (!/^[0-9a-fA-F]{3,8}$/.test(clean)) return svgText;
  const hex = `#${clean}`;
  if (/<svg[^>]*\sfill="[^"]*"/i.test(svgText)) {
    return svgText.replace(/(<svg[^>]*\sfill=")[^"]*(")/i, `$1${hex}$2`);
  }
  return svgText.replace(/<svg\s/i, `<svg fill="${hex}" `);
}

export function aplicarMolduraSvg(svgText, bgOption, theme) {
  if (!bgOption) return svgText;
  let bgFill = theme === 'light' ? '#f1f5f9' : '#1e293b';
  let rx = '8';
  if (bgOption === 'circle' || bgOption === 'round') {
    rx = '16';
  } else if (bgOption === 'rounded') {
    rx = '8';
  } else if (/^[0-9a-fA-F]{3,8}$/.test(String(bgOption).replace('#', ''))) {
    bgFill = `#${String(bgOption).replace('#', '')}`;
  }
  const innerContent = svgText.replace(/<svg[^>]*>/i, '').replace(/<\/svg>/i, '');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32" role="img"><rect width="32" height="32" rx="${rx}" fill="${bgFill}"/><g transform="translate(4, 4)">${innerContent}</g></svg>`;
}

export function injetarAutoTemaSvg(svgText, brandHex) {
  const darkInverted = isColorDark(brandHex) ? '#ffffff' : `#${brandHex}`;
  const lightInverted = isColorLight(brandHex) ? '#090d16' : `#${brandHex}`;
  const styleTag = `<style>:root{fill:${lightInverted};}@media(prefers-color-scheme:dark){:root,svg,path{fill:${darkInverted}!important;}}@media(prefers-color-scheme:light){:root,svg,path{fill:${lightInverted}!important;}}</style>`;
  return svgText.replace(/<svg([^>]*)>/i, `<svg$1>${styleTag}`);
}

function gerarSvgEmblemaMarca(item, corCustomizada) {
  const hex = normalizarCor(corCustomizada) || normalizarCor(item.hex) || '#10b981';
  const title = escapeXml(item.title || item.slug || 'Icon');
  const initials = escapeXml((item.title || item.slug || 'IC')
    .split(/\s+/)
    .map(w => w[0])
    .join('')
    .slice(0, 3)
    .toUpperCase());

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48" role="img" aria-label="${title}">
  <title>${title}</title>
  <rect width="48" height="48" rx="12" fill="${hex}"/>
  <text x="24" y="29" fill="#ffffff" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="16" font-weight="700" text-anchor="middle" dominant-baseline="middle">${initials}</text>
</svg>`;
}

async function obterSvgDoIcone(item, corCustomizada, theme = '', bg = '', env = {}, ctx = {}) {
  // Ajuste inteligente de contraste por tema
  let effectiveColor = normalizarCor(corCustomizada);
  if (!effectiveColor) {
    if ((theme === 'dark' || theme === 'black') && isColorDark(item.hex)) {
      effectiveColor = '#ffffff'; // Inverte marcas pretas em fundos escuros
    } else if ((theme === 'light' || theme === 'white') && isColorLight(item.hex)) {
      effectiveColor = '#090d16'; // Inverte marcas brancas em fundos claros
    }
  }

  const cacheKey = `${item.slug}_${effectiveColor || 'orig'}_${theme || 'none'}_${bg || 'none'}`;

  // 1. Camada 1: Cache em Memória do Isolate (<0.1ms)
  if (svgMemoryCache.has(cacheKey)) {
    // Preserva a origem original: placeholder em cache continua placeholder
    // (senao a 2a chamada do mesmo slug inexistente viraria "encontrado").
    const hit = svgMemoryCache.get(cacheKey);
    return { svg: hit.svg, source: hit.source };
  }

  let finalSvg = null;
  let source = 'EDGE-FALLBACK';

  // 2. Camada 2: Vetores SVG Oficiais Embutidos na Borda (<0.1ms - Top 135 marcas globais)
  if (TOP_VECTOR_PATHS && TOP_VECTOR_PATHS[item.slug]) {
    const pathD = TOP_VECTOR_PATHS[item.slug];
    const fill = effectiveColor || normalizarCor(item.hex) || '#000000';
    const safeTitle = escapeXml(item.title || item.slug);
    finalSvg = `<svg role="img" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" fill="${fill}"><title>${safeTitle}</title><path d="${pathD}"/></svg>`;
    source = 'EDGE-EMBEDDED-HIT';
  }

  // 3. Camada 3: R2, somente se houver binding (hoje nao ha)
  if (!finalSvg && env && env.ICONS_R2 && typeof env.ICONS_R2.get === 'function') {
    try {
      const obj = await env.ICONS_R2.get(`icons/svg/${item.slug}.svg`);
      if (obj) {
        let r2Svg = await obj.text();
        if (effectiveColor) {
          r2Svg = aplicarCorSvg(r2Svg, effectiveColor);
        } else if (!/<svg[^>]*\sfill=/i.test(r2Svg)) {
          r2Svg = aplicarCorSvg(r2Svg, item.hex);
        }
        finalSvg = r2Svg;
        source = 'R2-EDGE-HIT';
      }
    } catch (_) {}
  }

  // 4. Camada 4: Armazenamento Local / Static Assets (<1ms em ambiente local/Node)
  if (!finalSvg) {
    try {
      const fs = await import('fs');
      const path = await import('path');
      const { fileURLToPath } = await import('url');
      const curDir = path.dirname(fileURLToPath(import.meta.url));
      const localFile = path.join(curDir, 'svg', `${item.slug}.svg`);
      if (fs.existsSync(localFile)) {
        let localSvg = fs.readFileSync(localFile, 'utf8');
        if (effectiveColor) {
          localSvg = aplicarCorSvg(localSvg, effectiveColor);
        } else if (!/<svg[^>]*\sfill=/i.test(localSvg)) {
          localSvg = aplicarCorSvg(localSvg, item.hex);
        }
        finalSvg = localSvg;
        source = 'LOCAL-EDGE-DISK';
      }
    } catch (_) {}
  }

  // 5. Camada 5: Stashing Automático na Borda com Timeout Seguro de 800ms
  if (!finalSvg) {
    try {
      const upstreamUrl = `https://raw.githubusercontent.com/simple-icons/simple-icons/develop/icons/${item.slug}.svg`;
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 800);

      const res = await fetch(upstreamUrl, {
        signal: ctrl.signal,
        headers: { 'Accept': 'image/svg+xml' }
      });
      clearTimeout(timer);

      if (res.ok) {
        let rawSvg = await res.text();
        if (effectiveColor) {
          rawSvg = aplicarCorSvg(rawSvg, effectiveColor);
        } else if (!/<svg[^>]*\sfill=/i.test(rawSvg)) {
          rawSvg = aplicarCorSvg(rawSvg, item.hex);
        }
        finalSvg = rawSvg;
        source = 'UPSTREAM-EDGE-STASHED';

        if (ctx && typeof ctx.waitUntil === 'function' && env && env.ICONS_R2 && typeof env.ICONS_R2.put === 'function') {
          ctx.waitUntil(env.ICONS_R2.put(`icons/svg/${item.slug}.svg`, finalSvg, {
            httpMetadata: { contentType: 'image/svg+xml' }
          }));
        }
      }
    } catch (_) {}
  }

  // 6. Camada 6: Fallback com Emblema
  if (!finalSvg) {
    finalSvg = gerarSvgEmblemaMarca(item, effectiveColor);
    source = 'EDGE-VECTOR-FALLBACK';
  }

  // Aplicação de tema adaptativo se theme=auto
  if (theme === 'auto' && !corCustomizada) {
    finalSvg = injetarAutoTemaSvg(finalSvg, item.hex || '000000');
  }

  // Aplicação de moldura (bg=circle | rounded | hex)
  if (bg) {
    finalSvg = aplicarMolduraSvg(finalSvg, bg, theme);
  }

  if (svgMemoryCache.size >= SVG_MEMORY_CACHE_MAX) {
    svgMemoryCache.delete(svgMemoryCache.keys().next().value);
  }
  svgMemoryCache.set(cacheKey, { svg: finalSvg, source });
  return { svg: finalSvg, source };
}


// HTML_STUDIO importado de ./site-assets.js

const __hdrOrig = {
  async fetch(request, env = {}, ctx = {}) {
    const startTime = performance.now();
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/$/, '') || '/';

    // Antiabuso sem chave obrigatoria: Rate Limiting binding 60/min por IP
    // (namespace 1005, aproximado por colo, compartilhado entre isolates)
    // como bloqueio autoritativo no mesmo ponto da cota atual; bucket local
    // mantido p/ Remaining, cota diaria 500 e fallback se binding ausente/
    // falhar (nunca ilimitado). OPTIONS/405 seguem sem consumir nem chamar
    // o binding, como antes.
    const hasBinding = !!(env && env.RATE_LIMITER && typeof env.RATE_LIMITER.limit === 'function');
    let rlScope = hasBinding ? 'colo' : 'isolate-fallback';
    const { plano, keyId, config } = resolverPlanoEChave(request);
    const scopeHeaders = () => {
      const peek = peekRateLimit(keyId, config);
      return {
        'X-RateLimit-Limit': String(peek.limit),
        'X-RateLimit-Remaining': String(peek.remaining),
        'X-RateLimit-Scope': rlScope
      };
    };

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: { ...CORS_HEADERS, ...scopeHeaders() } });
    }

    // API publica somente leitura: escrita sem autorizacao nao existe.
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response(JSON.stringify({
        ok: false,
        error: 'METHOD_NOT_ALLOWED',
        message: 'Metodo nao permitido. API publica somente leitura: use GET.'
      }, null, 2), {
        status: 405,
        headers: { ...CORS_HEADERS, ...scopeHeaders(), 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Allow': 'GET, HEAD, OPTIONS' }
      });
    }

    let bindingBlocked = false;
    if (hasBinding) {
      try {
        const { success } = await env.RATE_LIMITER.limit({ key: 'icons:' + keyId.replace(/^ip_/, '') });
        if (!success) bindingBlocked = true;
      } catch (_) { rlScope = 'isolate-fallback'; /* binding indisponivel: vale o bucket local */ }
    }
    const rate = bindingBlocked
      ? { ok: false, error: 'RATE_LIMIT_EXCEEDED', message: `Limite de vazão por minuto excedido (${config.rpm}/min por IP). Aguarde o resfriamento.`, plano: config.nome, ...peekRateLimit(keyId, config), remaining: 0, resetSeconds: 60 }
      : aplicarRateLimit(keyId, config);

    const calcResponseHeaders = (contentType = 'application/json') => {
      const durationMs = performance.now() - startTime;
      return {
        ...CORS_HEADERS,
        'Content-Type': contentType,
        'X-Icons-Plan': plano,
        'X-RateLimit-Limit': String(rate.limit),
        'X-RateLimit-Remaining': String(rate.remaining),
        'X-RateLimit-Scope': rlScope,
        'X-RateLimit-Reset': String(rate.resetSeconds),
        'X-DailyLimit-Limit': String(rate.dailyLimit),
        'X-DailyLimit-Remaining': String(rate.dailyRemaining),
        'X-DailyLimit-Reset': String(rate.dailyResetSeconds),
        'X-Response-Time': `${durationMs.toFixed(2)}ms`,
        'Server-Timing': `total;dur=${durationMs.toFixed(2)}`
      };
    };

    if (!rate.ok) {
      return new Response(JSON.stringify({
        ok: false,
        code: 'RATE_LIMITED',
        error: rate.error,
        message: rate.message,
        plano: rate.plano,
        retryAfter: rate.resetSeconds
      }, null, 2), {
        status: 429,
        headers: {
          ...calcResponseHeaders('application/json'),
          'Cache-Control': 'no-store',
          'Retry-After': String(rate.resetSeconds)
        }
      });
    }

    // 0.1 Cache de borda Cloudflare (caches.default)
    const hasEdgeCache = typeof caches !== 'undefined' && caches.default && request.method === 'GET';
    const cacheKey = hasEdgeCache ? new Request(url.toString(), { method: 'GET' }) : null;
    if (hasEdgeCache && !path.includes('/health') && !path.includes('/status') && path !== '/') {
      try {
        const cached = await caches.default.match(cacheKey);
        if (cached) {
          const res = new Response(cached.body, cached);
          res.headers.set('CF-Cache-Status', 'HIT');
          res.headers.set('X-Edge-Cache', 'HIT');
          res.headers.set('X-RateLimit-Limit', String(rate.limit));
          res.headers.set('X-RateLimit-Remaining', String(rate.remaining));
          res.headers.set('X-RateLimit-Scope', rlScope);
          return res;
        }
      } catch (_) {}
    }

    // Ícones de interface originais (traço moderno), reutilizáveis.
    if (path === '/api/ui/icons.css' || path === '/api/ui/catalog' || path.startsWith('/api/ui/')) {
      const cache = 'public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400';
      if (path === '/api/ui/icons.css') return new Response(uiIconsCss(url.origin), {status:200,headers:{...calcResponseHeaders('text/css; charset=utf-8'),'Cache-Control':cache,'CDN-Cache-Control':cache,'X-Icon-Found':'true'}});
      if (path === '/api/ui/catalog') return new Response(JSON.stringify({ok:true,total:Object.keys(UI_ICONS).length,icones:Object.keys(UI_ICONS),css:'/api/ui/icons.css',svg:'/api/ui/{nome}.svg'},null,2),{status:200,headers:{...calcResponseHeaders('application/json'),'Cache-Control':cache}});
      const m = path.match(/^\/api\/ui\/([A-Za-z][A-Za-z0-9]*)\.svg$/);
      const svg = m ? uiIconSvg(m[1], normalizarCor(url.searchParams.get('color')) || '#000') : null;
      if (!svg) return new Response(JSON.stringify({ok:false,error:'UI_ICON_NOT_FOUND',catalogo:'/api/ui/catalog'},null,2),{status:404,headers:{...calcResponseHeaders('application/json'),'Cache-Control':'public, max-age=300','X-Icon-Found':'false'}});
      return new Response(svg,{status:200,headers:{...calcResponseHeaders('image/svg+xml; charset=utf-8'),'Cache-Control':'public, max-age=31536000, immutable','CDN-Cache-Control':'public, max-age=31536000, immutable','X-Icon-Found':'true'}});
    }

    // Status & Health
    const acceptsHtml = (request.headers.get('Accept') || '').includes('text/html');
    const wantsJson = url.searchParams.get('format') === 'json' || (request.headers.get('Accept') || '').includes('application/json');

    // Se for navegador acessando a raiz, entrega o Est?dio Visual Completo
    if (path === '/' && acceptsHtml && !wantsJson) {
      return new Response(HTML_STUDIO, {
        status: 200,
        headers: calcResponseHeaders('text/html; charset=utf-8')
      });
    }

    if (path === '/' || path === '/health' || path === '/status' || path === '/api/status') {
      return new Response(JSON.stringify({
        ok: true,
        service: 'Icons Pro API',
        status: 'online',
        versao: '1.0.0',
        totalIcones: ICONS_CATALOG.length,
        totalIconesUI: Object.keys(UI_ICONS).length,
        iconesUI: { css: 'GET /api/ui/icons.css (uma requisicao, SVG embutidos, mapeia classes fa-* para traco moderno)', svg: 'GET /api/ui/{nome}.svg?color={hex}', catalogo: 'GET /api/ui/catalog' },
        politicaVazao: '60/min por IP (Rate Limiting binding, aproximado por colo) + 500/dia por IP (bucket local); sem chave obrigatoria e sem plano pago/upgrade nesta API',
        rateLimit: { limiteMinuto: '60/min por IP, sem chave obrigatoria (chave inventada nao eleva)', escopo: 'X-RateLimit-Scope: colo = Rate Limiting binding compartilhado entre isolates do colo; isolate-fallback = bucket local se o binding faltar/falhar', cotaDiaria: '500/dia por IP no bucket local', excedido: '429 JSON code RATE_LIMITED + Retry-After + no-store' },
        cdnAnycast: true,
        descricao: 'API publica de icones SVG de marcas/tecnologias, fontes, simbolos e emojis para reuso nos sites do dono. Sem chave obrigatoria e somente leitura (escrita 405). Marcas e logotipos pertencem aos respectivos donos; esta API nao tem vinculo oficial com as marcas, plataformas ou fontes citadas.',
        cobertura: { icones: ICONS_CATALOG.length, vetoresEmbutidos: Object.keys(TOP_VECTOR_PATHS).length, fontes: SOVEREIGN_FONTS_CATALOG.length, simbolos: SOVEREIGN_SYMBOLS_CATALOG.length, emojis: EMOJIS_CATALOG.length, conferidoEm: '2026-12-15', aviso: 'Contagens do catalogo embutido nesta versao, conferidas em 2026-12-15; nao e catalogo completo de todas as marcas/fontes/emojis existentes. Icone do catalogo sem vetor embutido depende da fonte externa declarada abaixo e, sem ela, cai no placeholder (X-Icon-Found: false). Fonte no catalogo nao garante arquivo: ver X-Font-File-Available (ubuntu sem arquivo).' },
        fonteExterna: { icones: 'simple-icons (raw.githubusercontent.com/simple-icons/simple-icons), consultado somente dentro desta API para slug fora dos vetores embutidos, com timeout de 800ms e cache de memoria; o consumidor nunca chama o terceiro direto', fontes: 'Google Fonts (metadata + woff2 de fonts.gstatic.com na origem), arquivos guardados no KV desta API e servidos por ela; licenca/origem declaradas no CSS e em fontes.licencas', vinculoOficial: false },
        acesso: { semChaveObrigatoria: true, somenteLeitura: true, escrita: '405 METHOD_NOT_ALLOWED (Allow: GET, HEAD, OPTIONS)', cota: '60/min por IP (binding, aproximado por colo, nao global) + 500/dia por IP (bucket local do isolate); chave inventada nao eleva o limite; nao ha plano pago/upgrade', remaining: 'X-RateLimit-Remaining e estimativa local do isolate; quem bloqueia por minuto e o binding (X-RateLimit-Scope: colo)', cache: 'icone real e woff2 disponivel: immutable 1 ano; placeholder/404: 300s; CSS de fonte do catalogo: 1 dia / 7 dias na borda; health: no-store', hospedagem: 'Cloudflare Workers; sem garantia de latencia; cdnAnycast acima e campo legado de compatibilidade, nao promessa de desempenho' },
        storageR2: !!(env && env.ICONS_R2),
        storageKVFontes: !!(env && env.FONTS_KV),
        slugInexistente: {
          padrao: '200 com SVG placeholder + X-Icon-Found: false + X-Icon-Placeholder: true + cache 300s (compatibilidade com <img> existente)',
          strict: 'GET /api/icons/{slug}.svg?strict=1 -> 404 com o mesmo SVG placeholder, para quem consome por fetch/codigo',
          info: 'GET /api/icons/info?name={slug} -> 404 JSON ICON_NOT_FOUND'
        },
        aliasPng: 'GET /api/icons/{slug}.png -> 308 para /api/icons/{slug}.svg com a mesma query. Esta API entrega SVG, nao PNG; <img> e CSS seguem o redirect e o Content-Type final e image/svg+xml.',
        fontes: {
          catalogo: SOVEREIGN_FONTS_CATALOG.length,
          cssExistente: 'GET /api/fonts/css/{id}.css -> 200 text/css + X-Font-Found: true + cache publico 1 dia / 7 dias na borda (sem immutable); X-Font-File-Available diz se o woff2 ja esta no storage',
          cssInexistente: 'GET /api/fonts/css/{id}.css fora do catalogo -> 404 text/css com comentario CSS valido (sem @font-face falso) + X-Font-Found: false + cache 300s; pagina que importa cai na fonte fallback, nao quebra',
          arquivoAusente: 'GET /api/fonts/{id}.woff2 e /api/fonts/download/{id} sem arquivo no storage -> 404 JSON FONT_NOT_FOUND + cache 300s',
          arquivos: 'woff2 latin + latin-ext no KV icons-pro-fonts (R2 indisponivel nesta conta: buckets API 403/10003), servidos por esta API sem chave, cache immutable 1 ano + CDN-Cache-Control; CSS declara licenca/origem e unicode-range por subset; pesos/italicos conforme o metadata da fonte: estaticas multi-peso por arquivo {id}-{peso}[i].woff2 e variaveis com italico {id}-italic.woff2 na faixa wght',
          licencas: '47 OFL + 2 Apache-2.0 (permanent-marker, roboto-slab) conferidas no metadata do Google Fonts; ubuntu e UFL (fora de OFL/Apache) e ficou sem arquivo, X-Font-File-Available: false, ate decisao'
        },
        upstream: {
          simpleIcons: 'Fonte declarada: slug fora dos 135 vetores embutidos e consultado dentro desta API em raw.githubusercontent.com/simple-icons/simple-icons, com timeout de 800ms e cache de memoria (sem binding R2 hoje). O site consumidor nunca chama o terceiro direto; sem upstream, cai no emblema placeholder.'
        },
        timestamp: new Date().toISOString()
      }, null, 2), {
        status: 200,
        headers: { ...calcResponseHeaders('application/json'), 'Cache-Control': 'no-store' }
      });
    }

    
    // ── Fontes WOFF2 (/api/fonts/:name ou /fonts/:name) ──
    // Modulos de catalogo da landing: o script inline da raiz faz
    // import { ICONS_CATALOG } from './catalog.js' (e fonts/symbols/
    // emojis-catalog.js). Sem esta rota, /catalog.js caia na coringa de
    // slug e voltava SVG placeholder 200 (image/svg+xml), o import do
    // navegador falhava por MIME e o modulo inteiro da landing morria
    // (explorador nao renderizava). Serve os mesmos catalogos ja
    // importados pelo worker, gerados uma vez por isolate; somente
    // leitura, sem chave, mesma cota das demais rotas.
    const catalogModules = {
      '/catalog.js': ['ICONS_CATALOG', ICONS_CATALOG],
      '/fonts-catalog.js': ['SOVEREIGN_FONTS_CATALOG', SOVEREIGN_FONTS_CATALOG],
      '/symbols-catalog.js': ['SOVEREIGN_SYMBOLS_CATALOG', SOVEREIGN_SYMBOLS_CATALOG],
      '/emojis-catalog.js': ['EMOJIS_CATALOG', EMOJIS_CATALOG]
    };
    if (catalogModules[path]) {
      const [exportName, data] = catalogModules[path];
      globalThis.__iconsCatalogModules ||= {};
      globalThis.__iconsCatalogModules[path] ||=
        `export const ${exportName} = ${JSON.stringify(data)};\nexport default ${exportName};\n`;
      return new Response(globalThis.__iconsCatalogModules[path], {
        status: 200,
        headers: {
          ...calcResponseHeaders('text/javascript; charset=utf-8'),
          'Cache-Control': 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400',
          'CDN-Cache-Control': 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400',
          'X-Catalog-Items': String(data.length)
        }
      });
    }

    if (path === '/api/fonts' || path === '/fonts' || path === '/api/fonts/list') {
      return new Response(JSON.stringify({
        ok: true,
        service: 'Icons & Fontes Pro — Catálogo de Fontes',
        totalFontes: SOVEREIGN_FONTS_CATALOG.length,
        descricao: 'Catalogo de 50 familias de fontes conferido em 2026-12-15. Os rotulos de plataforma (Canva, CapCut, Adobe, TikTok, Figma) sao agrupamento tematico do catalogo, sem vinculo com essas plataformas; a origem dos arquivos e o Google Fonts (declarada no CSS), com licenca por familia nos campos abaixo. Arquivo so e entregue quando esta no storage (arquivoNoStorage); ubuntu esta sem arquivo.',
        fontes: SOVEREIGN_FONTS_CATALOG.map(f => ({ ...f, licenca: (FONT_META[f.id]||{}).license || null, pesoEntregue: (FONT_META[f.id]||{}).weight || null, estilosEntregues: (FONT_META[f.id]||{}).styles || [], arquivosEntregues: ((FONT_META[f.id]||{}).files||[]).map(x => x.file), subsetsEntregues: [...new Set(((FONT_META[f.id]||{}).files||[]).map(x => x.subset))], arquivoNoStorage: (FONT_META[f.id]||{}).status === 'baixada' }))
      }, null, 2), {
        status: 200,
        headers: { ...calcResponseHeaders('application/json'), 'Cache-Control': 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400', 'CDN-Cache-Control': 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400' }
      });
    }

    // CSS @font-face: id fora do catalogo NAO ganha @font-face falso nem
    // cache immutable de 1 ano (antes: 200 immutable apontando para woff2
    // inexistente). 404 com corpo text/css valido (so comentario): quem
    // importa via <link>/@import cai na fonte fallback e a pagina nao
    // quebra; quem consome por codigo ve o status honesto. Id nunca e
    // refletido no corpo (sem injecao de CSS).
    if (path.startsWith('/api/fonts/css/') || path.startsWith('/fonts/css/')) {
      const fontId = path.split('/').pop().toLowerCase().replace(/\.css$/, '');
      const font = /^[a-z0-9][a-z0-9-]*$/.test(fontId)
        ? SOVEREIGN_FONTS_CATALOG.find(f => f.id === fontId)
        : null;
      if (!font) {
        return new Response('/* Fonte nao encontrada nesta API. Catalogo: GET /api/fonts */\n', {
          status: 404,
          headers: {
            ...calcResponseHeaders('text/css; charset=utf-8'),
            'Cache-Control': 'public, max-age=300, s-maxage=300',
            'CDN-Cache-Control': 'public, max-age=300, s-maxage=300',
            'X-Font-Found': 'false',
            'X-Font-File-Available': 'false'
          }
        });
      }
      const fontFile = String(font.fileName || `${font.id}.woff2`).split('/').pop();
      const fmeta = FONT_META[font.id] || null;
      let fileAvailable = false;
      if (env && env.FONTS_KV) {
        try { fileAvailable = !!(await env.FONTS_KV.get(`fonts/${font.id}.json`)); } catch (_) {}
      }
      if (!fileAvailable && env && env.ICONS_R2) {
        try {
          const head = typeof env.ICONS_R2.head === 'function'
            ? await env.ICONS_R2.head(`fonts/${fontFile}`)
            : await env.ICONS_R2.get(`fonts/${fontFile}`);
          fileAvailable = !!head;
        } catch (_) {}
      }
      const fontName = String(font.name || font.id).replace(/\\/g, '').replace(/'/g, '');
      const lic = fmeta ? (fmeta.license === 'ofl' ? 'SIL Open Font License 1.1 (OFL)' : fmeta.license === 'apache2' ? 'Apache License 2.0' : fmeta.license) : 'desconhecida';
      let css = `/* ${fontName} - licenca: ${lic} - origem: Google Fonts (metadata + woff2 fonts.gstatic.com), subsets latin/latin-ext servidos por esta API. */\n`;
      if (fileAvailable && fmeta && fmeta.files.length) {
        for (const ff of fmeta.files) {
          css += `@font-face {\n  font-family: '${fontName}';\n  src: url('/api/fonts/${ff.file}') format('woff2');\n  font-weight: ${ff.weight || fmeta.weight || '400'};\n  font-style: ${ff.style || 'normal'};\n  font-display: swap;${ff.unicodeRange ? `\n  unicode-range: ${ff.unicodeRange};` : ''}\n}\n`;
        }
      } else {
        css += `/* Arquivo woff2 ainda nao esta no storage desta API (X-Font-File-Available: false); a pagina cai na fonte fallback. */\n@font-face {\n  font-family: '${fontName}';\n  src: url('/api/fonts/${fontFile}') format('woff2');\n  font-weight: ${(fmeta && fmeta.weight) || '400'};\n  font-style: normal;\n  font-display: swap;\n}\n`;
      }
      return new Response(css, {
        status: 200,
        headers: {
          ...calcResponseHeaders('text/css; charset=utf-8'),
          // Sem immutable: o CSS pode passar a apontar para arquivo real
          // (ou mudar) sem ficar preso 1 ano no cliente/borda.
          'Cache-Control': 'public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400',
          'CDN-Cache-Control': 'public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400',
          'X-Font-Found': 'true',
          'X-Font-File-Available': fileAvailable ? 'true' : 'false',
          'X-Font-License': fmeta ? fmeta.license : 'unknown'
        }
      });
    }

    // Arquivo woff2 / download: ausente -> 404 JSON FONT_NOT_FOUND com
    // cache curto (antes caia no 404 generico de endpoint).
    if (path.startsWith('/api/fonts/') || path.startsWith('/fonts/')) {
      const isDownload = path.startsWith('/api/fonts/download/') || path.startsWith('/fonts/download/');
      let fontFile = path.split('/').pop().toLowerCase();
      if (!fontFile.endsWith('.woff2')) fontFile += '.woff2';
      const fontId = fontFile.replace(/\.woff2$/, '');
      const inCatalog = SOVEREIGN_FONTS_CATALOG.some(f => f.id === fontId);
      if (/^[a-z0-9][a-z0-9.-]*\.woff2$/.test(fontFile)) {
        try {
          const fs = await import('fs');
          const pathModule = await import('path');
          const { fileURLToPath } = await import('url');
          const curDir = pathModule.dirname(fileURLToPath(import.meta.url));
          const localFont = pathModule.join(curDir, 'fonts', fontFile);
          if (fs.existsSync(localFont)) {
            const fontBuf = fs.readFileSync(localFont);
            return new Response(fontBuf, {
              status: 200,
              headers: {
                ...CORS_HEADERS,
                'Content-Type': 'font/woff2',
                ...(isDownload ? { 'Content-Disposition': `attachment; filename="${fontFile}"` } : {}),
                'Cache-Control': 'public, max-age=31536000, immutable',
                'X-Font-Found': 'true',
                'X-Font-File-Available': 'true'
              }
            });
          }
        } catch (_) {}
        const fmetaFile = Object.values(FONT_META).find(m => m.files && m.files.some(x => x.file === fontFile)) || null;
        const filePermitido = !!fmetaFile;
        if (filePermitido && env && env.FONTS_KV) {
          try {
            const buf = await env.FONTS_KV.get(`fonts/${fontFile}`, { type: 'arrayBuffer' });
            if (buf) {
              return new Response(buf, {
                status: 200,
                headers: {
                  ...calcResponseHeaders('font/woff2'),
                  ...(isDownload ? { 'Content-Disposition': `attachment; filename="${fontFile}"` } : {}),
                  'Cache-Control': 'public, max-age=31536000, immutable',
                  'CDN-Cache-Control': 'public, max-age=31536000, immutable',
                  'X-Font-Found': 'true',
                  'X-Font-File-Available': 'true',
                  'X-Font-License': fmetaFile.license
                }
              });
            }
          } catch (_) {}
        }
        if (env && env.ICONS_R2) {
          try {
            const obj = await env.ICONS_R2.get(`fonts/${fontFile}`);
            if (obj) {
              return new Response(obj.body, {
                status: 200,
                headers: {
                  ...calcResponseHeaders('font/woff2'),
                  ...(isDownload ? { 'Content-Disposition': `attachment; filename="${fontFile}"` } : {}),
                  'Cache-Control': 'public, max-age=31536000, immutable',
                  'X-Font-Found': 'true',
                  'X-Font-File-Available': 'true'
                }
              });
            }
          } catch (_) {}
        }
      }
      return new Response(JSON.stringify({
        ok: false,
        error: 'FONT_NOT_FOUND',
        fonte: fontId,
        noCatalogo: inCatalog,
        message: inCatalog
          ? 'Fonte esta no catalogo, mas o arquivo woff2 ainda nao esta no storage desta API.'
          : 'Fonte fora do catalogo desta API.',
        dica: 'Catalogo: GET /api/fonts'
      }, null, 2), {
        status: 404,
        headers: {
          ...calcResponseHeaders('application/json'),
          'Cache-Control': 'public, max-age=300, s-maxage=300',
          'CDN-Cache-Control': 'public, max-age=300, s-maxage=300',
          'X-Font-Found': inCatalog ? 'true' : 'false',
          'X-Font-File-Available': 'false'
        }
      });
    }

    // ── Simbolos, moedas e entidades HTML (/api/simbolos) ──
    if (path === '/api/simbolos' || path === '/api/simbolos/todos' || path === '/simbolos') {
      const q = (url.searchParams.get('q') || '').trim().toLowerCase();
      const cat = (url.searchParams.get('categoria') || url.searchParams.get('cat') || '').trim().toLowerCase();
      
      let list = SOVEREIGN_SYMBOLS_CATALOG;
      if (cat && cat !== 'todas') {
        list = list.filter(s => s.cat.toLowerCase().includes(cat));
      }
      if (q) {
        list = list.filter(s => 
          s.name.toLowerCase().includes(q) ||
          s.char.includes(q) ||
          s.entity.toLowerCase().includes(q) ||
          (s.tags && s.tags.some(t => t.toLowerCase().includes(q)))
        );
      }

      const categorias = ['Todas', ...new Set(SOVEREIGN_SYMBOLS_CATALOG.map(s => s.cat))];

      return new Response(JSON.stringify({
        ok: true,
        service: 'Símbolos, Moedas & Entidades HTML Pro',
        total: list.length,
        totalCatalogo: SOVEREIGN_SYMBOLS_CATALOG.length,
        categorias,
        simbolos: list
      }, null, 2), {
        status: 200,
        headers: calcResponseHeaders('application/json')
      });
    }

    if (path.startsWith('/api/simbolos/busca')) {
      const q = (url.searchParams.get('q') || '').trim().toLowerCase();
      const list = SOVEREIGN_SYMBOLS_CATALOG.filter(s => 
        s.name.toLowerCase().includes(q) ||
        s.char.includes(q) ||
        s.entity.toLowerCase().includes(q) ||
        (s.tags && s.tags.some(t => t.toLowerCase().includes(q)))
      );
      return new Response(JSON.stringify({ ok: true, query: q, total: list.length, resultados: list }, null, 2), {
        status: 200,
        headers: calcResponseHeaders('application/json')
      });
    }

    // ── Emojis do catalogo embutido (/api/emojis) ──
    if (path === '/api/emojis' || path === '/api/emojis/todos' || path === '/emojis') {
      const q = (url.searchParams.get('q') || '').trim().toLowerCase();
      const grupo = (url.searchParams.get('grupo') || url.searchParams.get('group') || '').trim().toLowerCase();
      const page = Math.max(1, parseInt(url.searchParams.get('page') || '1', 10));
      const perPage = Math.min(500, Math.max(1, parseInt(url.searchParams.get('perPage') || '100', 10)));

      let list = EMOJIS_CATALOG;
      if (grupo && grupo !== 'todos') {
        list = list.filter(e => e.g.toLowerCase().includes(grupo));
      }
      if (q) {
        list = list.filter(e => e.n.toLowerCase().includes(q) || e.c.includes(q) || e.s.toLowerCase().includes(q));
      }

      const total = list.length;
      const startIndex = (page - 1) * perPage;
      const paginated = list.slice(startIndex, startIndex + perPage);
      const grupos = ['Todos', ...new Set(EMOJIS_CATALOG.map(e => e.g))];

      return new Response(JSON.stringify({
        ok: true,
        service: 'Emojis Pro (catalogo embutido de 5.042 itens, conferido em 2026-12-15)',
        page,
        perPage,
        total,
        totalCatalogo: EMOJIS_CATALOG.length,
        grupos,
        emojis: paginated
      }, null, 2), {
        status: 200,
        headers: calcResponseHeaders('application/json')
      });
    }

    if (path.startsWith('/api/emojis/busca')) {
      const q = (url.searchParams.get('q') || '').trim().toLowerCase();
      const limit = Math.min(200, Math.max(1, parseInt(url.searchParams.get('limit') || '50', 10)));
      const list = EMOJIS_CATALOG.filter(e => e.n.toLowerCase().includes(q) || e.c.includes(q) || e.s.toLowerCase().includes(q)).slice(0, limit);
      return new Response(JSON.stringify({ ok: true, query: q, total: list.length, resultados: list }, null, 2), {
        status: 200,
        headers: calcResponseHeaders('application/json')
      });
    }

    // Busca de Marcas / Ícones
    if (path === '/api/icons/search' || path === '/search') {
      const q = (url.searchParams.get('q') || '').trim();
      const limit = Math.min(Math.max(parseInt(url.searchParams.get('limit') || '50', 10) || 50, 1), 200);
      const resultados = buscarIcones(q, limit);

      return new Response(JSON.stringify({
        ok: true,
        query: q,
        total: resultados.length,
        catalogoTotal: ICONS_CATALOG.length,
        resultados: resultados.map(i => ({
          title: i.title,
          slug: i.slug,
          hex: i.hex,
          aliases: i.aliases || [],
          url_svg: `/api/icons/${i.slug}.svg`
        }))
      }, null, 2), {
        status: 200,
        headers: { ...calcResponseHeaders('application/json'), 'Cache-Control': 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400', 'CDN-Cache-Control': 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400' }
      });
    }

    // Metadados do Ícone
    if (path === '/api/icons/info' || path === '/info') {
      const query = (url.searchParams.get('name') || url.searchParams.get('slug') || url.searchParams.get('q') || '').trim();
      const item = localizarIcone(query);

      if (!item) {
        return new Response(JSON.stringify({
          ok: false,
          error: 'ICON_NOT_FOUND',
          query,
          catalogoTotal: ICONS_CATALOG.length,
          dica: 'Consulte /api/icons/search?q=' + encodeURIComponent(query) + ' para ver termos aproximados.'
        }, null, 2), {
          status: 404,
          headers: { ...calcResponseHeaders('application/json'), 'Cache-Control': 'public, max-age=300, s-maxage=300', 'X-Icon-Found': 'false', 'X-Icon-Placeholder': 'false' }
        });
      }

      return new Response(JSON.stringify({
        ok: true,
        icone: {
          title: item.title,
          slug: item.slug,
          hex: item.hex,
          cor_oficial: `#${item.hex}`,
          aliases: item.aliases || [],
          url_svg: `/api/icons/${item.slug}.svg`,
          cdn_url: `${url.origin}/api/icons/${item.slug}.svg`
        }
      }, null, 2), {
        status: 200,
        headers: { ...calcResponseHeaders('application/json'), 'Cache-Control': 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400', 'CDN-Cache-Control': 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400', 'X-Icon-Found': 'true', 'X-Icon-Placeholder': 'false' }
      });
    }

    // Renderizacao / entrega de SVG por slug
    const cleanPath = path.replace(/\.(svg|png)$/i, '');
    const match = cleanPath.match(/^\/api\/icons\/([a-zA-Z0-9_\-\.]+)$/i) || cleanPath.match(/^\/([a-zA-Z0-9_\-\.]+)$/i);
    if (match && cleanPath !== '/' && cleanPath !== '/health' && cleanPath !== '/status' && cleanPath !== '/api/status' && cleanPath !== '/api/icons/search' && cleanPath !== '/api/icons/info' && cleanPath !== '/search' && cleanPath !== '/info') {
      // Alias .png: esta API nao entrega PNG. Antes devolvia SVG 200 na
      // URL .png (extensao mentia, cache immutable). Agora 308 para a
      // URL .svg com a mesma query: <img>/CSS seguem o redirect, o
      // Content-Type final e honesto e ?strict=1 continua valendo no
      // destino. Redirect com cache curto, nunca immutable.
      if (/\.png$/i.test(path)) {
        return new Response(null, {
          status: 308,
          headers: {
            ...calcResponseHeaders('image/svg+xml; charset=utf-8'),
            'Location': `${cleanPath}.svg${url.search}`,
            'Cache-Control': 'public, max-age=300, s-maxage=300',
            'CDN-Cache-Control': 'public, max-age=300, s-maxage=300',
            'X-Icon-Alias': 'png-to-svg'
          }
        });
      }
      const rawSlug = match[1];
      const color = url.searchParams.get('color') || url.searchParams.get('c');
      const theme = (url.searchParams.get('theme') || url.searchParams.get('t') || '').toLowerCase();
      const bg = url.searchParams.get('bg');
      const foundItem = localizarIcone(rawSlug);
      const item = foundItem || {
        title: rawSlug,
        slug: titleToSlug(rawSlug),
        hex: '10b981'
      };

      const { svg: svgContent, source } = await obterSvgDoIcone(item, color, theme, bg, env, ctx);
      // Reutilizavel em qualquer site: slug desconhecido continua 200 com
      // emblema generico (nao quebra <img> existente), mas avisa em
      // X-Icon-Found: false / X-Icon-Placeholder: true e nao fica em cache
      // imutavel por 1 ano. Quem consome por codigo usa ?strict=1 e recebe
      // 404 com o mesmo SVG placeholder. Icone real vindo da borda/upstream
      // conta como encontrado mesmo se ainda nao estiver no catalogo local;
      // emblema de fallback nunca conta como encontrado.
      const iconFound = source !== 'EDGE-VECTOR-FALLBACK';
      const strictParam = (url.searchParams.get('strict') || '').toLowerCase();
      const placeholderParam = (url.searchParams.get('placeholder') || '').toLowerCase();
      const strict = ['1', 'true', 'yes'].includes(strictParam) || ['0', 'false', 'no'].includes(placeholderParam);
      const cacheControl = iconFound
        ? 'public, max-age=31536000, s-maxage=31536000, stale-while-revalidate=86400, immutable'
        : 'public, max-age=300, s-maxage=300';

      return new Response(svgContent, {
        status: (!iconFound && strict) ? 404 : 200,
        headers: {
          ...calcResponseHeaders('image/svg+xml; charset=utf-8'),
          'Cache-Control': cacheControl,
          'CDN-Cache-Control': cacheControl,
          'Cloudflare-CDN-Cache-Control': cacheControl,
          'X-Icon-Found': iconFound ? 'true' : 'false',
          'X-Icon-Placeholder': iconFound ? 'false' : 'true',
          'X-Edge-Delivery': source,
          'X-Edge-Anycast': 'Cloudflare Workers'
        }
      });
    }

    return new Response(JSON.stringify({
      ok: false,
      error: 'ENDPOINT_NOT_FOUND',
      endpointsValidos: [
        'GET /',
        'GET /health',
        'GET /api/ui/icons.css',
        'GET /api/ui/catalog',
        'GET /api/ui/{nome}.svg',
        'GET /api/icons/search?q={termo}',
        'GET /api/icons/info?name={slug}',
        'GET /api/icons/{slug}.svg?color={hex}',
        'GET /api/icons/{slug}.svg?strict=1 (slug inexistente -> 404; sem strict -> 200 placeholder)',
        'GET /api/icons/{slug}.png -> 308 para /api/icons/{slug}.svg (esta API entrega SVG, nao PNG)',
        'GET /api/fonts',
        'GET /api/fonts/css/{id}.css (id fora do catalogo -> 404 text/css, cache 300s)',
        'GET /api/fonts/{id}.woff2 (arquivo ausente -> 404 FONT_NOT_FOUND)',
        'GET /api/simbolos?q={termo}',
        'GET /api/emojis?q={termo}'
      ]
    }, null, 2), {
      status: 404,
      headers: { ...calcResponseHeaders('application/json'), 'Cache-Control': 'public, max-age=300, s-maxage=300' }
    });
  }
};

// --- headers 20261216 (lote maputo2): nosniff + referrer + Reset epoch + Allow no 405 ---
// Nao exige chave: chave falsa nao eleva limite (bucket/limite sao por IP).
const __hdrBuckets = new Map();
function __hdrEpoch(v) {
  const nowSec = Math.floor(Date.now() / 1000);
  const n = Number(v);
  if (!Number.isFinite(n) || n <= 0) return Math.ceil((nowSec + 1) / 60) * 60;
  if (n < 1000000000) return nowSec + Math.ceil(n); // era "segundos restantes"
  if (n <= nowSec) return Math.ceil((nowSec + 1) / 60) * 60;
  return Math.ceil(n);
}
export default {
  async fetch(request, env, ctx) {
    const LIMIT = 60;
    let qr = null;
    if (false && request.method !== "OPTIONS") {
      const ip = request.headers.get("cf-connecting-ip") || "sem-ip";
      const win = Math.floor(Date.now() / 60000);
      const key = ip + ":" + win;
      const n = (__hdrBuckets.get(key) || 0) + 1;
      __hdrBuckets.set(key, n);
      if (__hdrBuckets.size > 5000) { for (const k of __hdrBuckets.keys()) if (!k.endsWith(":" + win)) __hdrBuckets.delete(k); while (__hdrBuckets.size > 5000) __hdrBuckets.delete(__hdrBuckets.keys().next().value); }
      qr = { remaining: Math.max(0, LIMIT - n), reset: (win + 1) * 60 };
      if (n > LIMIT) {
        return new Response(JSON.stringify({ ok: false, code: "RATE_LIMITED", error: "Limite de " + LIMIT + " pedidos/min por IP excedido." }), {
          status: 429,
          headers: { "Content-Type": "application/json; charset=utf-8", "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS", "Access-Control-Allow-Headers": "Content-Type, Authorization, x-api-key",
            "Access-Control-Expose-Headers": "X-RateLimit-Limit, X-RateLimit-Remaining, X-RateLimit-Reset, X-RateLimit-Scope, Retry-After",
            "Cache-Control": "no-store", "Retry-After": String(Math.max(1, qr.reset - Math.floor(Date.now() / 1000))),
            "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer",
            "X-RateLimit-Limit": String(LIMIT), "X-RateLimit-Remaining": "0",
            "X-RateLimit-Reset": String(qr.reset), "X-RateLimit-Scope": "isolate" }
        });
      }
    }
    let res;
    try { res = await __hdrOrig.fetch(request, env, ctx); }
    catch (_) {
      res = new Response(JSON.stringify({ ok: false, code: "INTERNAL_ERROR", error: "Erro interno temporario." }),
        { status: 500, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
    }
    if (res.status === 101) return res;
    const headers = new Headers(res.headers);
    headers.set("X-Content-Type-Options", "nosniff");
    headers.set("Referrer-Policy", "no-referrer");
    if (!headers.has("Access-Control-Allow-Origin")) headers.set("Access-Control-Allow-Origin", "*");
    if (qr) {
      headers.set("X-RateLimit-Limit", String(LIMIT));
      headers.set("X-RateLimit-Remaining", String(qr.remaining));
      headers.set("X-RateLimit-Reset", String(qr.reset));
      headers.set("X-RateLimit-Scope", "isolate");
    } else {
      if (!headers.has("X-RateLimit-Limit")) headers.set("X-RateLimit-Limit", String(LIMIT));
      if (!headers.has("X-RateLimit-Remaining")) headers.set("X-RateLimit-Remaining", String(request.method === "OPTIONS" ? LIMIT : Math.max(0, LIMIT - 1)));
      headers.set("X-RateLimit-Reset", String(__hdrEpoch(headers.get("X-RateLimit-Reset"))));
      if (!headers.has("X-RateLimit-Scope")) headers.set("X-RateLimit-Scope", "isolate-fallback");
    }
    if (headers.has("X-DailyLimit-Reset")) headers.set("X-DailyLimit-Reset", String(__hdrEpoch(headers.get("X-DailyLimit-Reset"))));
    const expose = new Set((headers.get("Access-Control-Expose-Headers") || "").split(",").map(x => x.trim()).filter(Boolean));
    ["X-RateLimit-Limit", "X-RateLimit-Remaining", "X-RateLimit-Reset", "X-RateLimit-Scope", "Retry-After"].forEach(h => expose.add(h));
    headers.set("Access-Control-Expose-Headers", [...expose].join(", "));
    if (res.status === 405 && !headers.has("Allow")) headers.set("Allow", "GET, HEAD, OPTIONS");
    if (!headers.has("Cache-Control")) headers.set("Cache-Control", "no-store");
    const noBody = [204, 205, 304].includes(res.status) || request.method === "HEAD";
    if (!noBody || res.status === 304) headers.delete("Content-Length");
    return new Response(noBody ? null : res.body, { status: res.status, statusText: res.statusText, headers });
  }
};
