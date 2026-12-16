/**
 * icons-pro.js
 * SDK JavaScript (módulos ES) da Icons Pro API — somente leitura.
 *
 * Host padrão: o Worker Cloudflare publicado. Sem chave obrigatória:
 * este cliente nunca envia chave em header nem em query, e nenhuma
 * chave eleva cota ou plano. Proteção da API é antiabuso por IP
 * (60 req/min e 500/dia); ao receber 429, respeite `Retry-After`.
 *
 * @see https://github.com/clepta2/icons-pro
 */

const DEFAULT_BASE_URL = 'https://icons-pro-api.maputo2.workers.dev';

function normalizeBaseUrl(value) {
  const url = new URL(String(value));
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new TypeError('baseUrl deve ser uma URL http(s) válida');
  }
  return url.toString().replace(/\/+$/, '');
}

function cleanSlug(slug) {
  return String(slug ?? '')
    .toLowerCase()
    .trim()
    .replace(/\.(svg|png)$/, '');
}

function cleanHex(value) {
  return String(value).trim().replace(/^#/, '');
}

export class IconsPro {
  static baseUrl = DEFAULT_BASE_URL;
  static #fetch = null;

  /**
   * @param {{ baseUrl?: string, fetch?: typeof fetch }} [config]
   *   baseUrl: override opcional do host (ex.: ambiente próprio).
   *   fetch: implementação opcional (testes/ambientes sem fetch global).
   * Qualquer outro campo é ignorado — em especial, nenhuma chave é
   * aceita, guardada ou enviada.
   */
  static configure(config = {}) {
    if (config.baseUrl !== undefined) {
      this.baseUrl = normalizeBaseUrl(config.baseUrl);
    }
    if (config.fetch !== undefined) {
      if (typeof config.fetch !== 'function') {
        throw new TypeError('fetch deve ser uma função');
      }
      this.#fetch = config.fetch;
    }
  }

  /** Volta ao host padrão e ao fetch global. */
  static reset() {
    this.baseUrl = DEFAULT_BASE_URL;
    this.#fetch = null;
  }

  /**
   * URL do SVG do ícone (rota documentada: GET /api/icons/{slug}.svg).
   * @param {string} slug
   * @param {{ color?: string, bg?: string, theme?: string }} [options]
   *   color/bg: hex com ou sem '#'. theme: repassado como `theme`.
   * @returns {string} '' se o slug estiver vazio.
   */
  static getIconUrl(slug, options = {}) {
    const clean = cleanSlug(slug);
    if (!clean) return '';
    const params = new URLSearchParams();
    if (options.color) params.set('color', cleanHex(options.color));
    if (options.bg) params.set('bg', cleanHex(options.bg));
    if (options.theme) params.set('theme', String(options.theme));
    const query = params.toString() ? `?${params.toString()}` : '';
    return `${this.baseUrl}/api/icons/${encodeURIComponent(clean)}.svg${query}`;
  }

  static async #getJson(path, options = {}) {
    const doFetch = options.fetch ?? this.#fetch ?? globalThis.fetch;
    if (typeof doFetch !== 'function') {
      return { ok: false, status: 0, error: 'fetch indisponível neste ambiente' };
    }
    let resp;
    try {
      resp = await doFetch(`${this.baseUrl}${path}`, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: options.signal,
      });
    } catch (err) {
      return { ok: false, status: 0, error: String(err?.message ?? err) };
    }
    if (!resp.ok) {
      const out = { ok: false, status: resp.status };
      const retryAfter = resp.headers?.get?.('retry-after');
      if (retryAfter) out.retryAfter = retryAfter;
      return out;
    }
    try {
      return await resp.json();
    } catch {
      return { ok: false, status: resp.status, error: 'resposta não é JSON válido' };
    }
  }

  /** GET /health — saúde, versão e total de ícones. */
  static async health(options = {}) {
    return this.#getJson('/health', options);
  }

  /**
   * GET /api/icons/search?q={termo}&limit={1-200}
   * @returns {Promise<object>} corpo da API; em erro HTTP/rede,
   *   { ok: false, status, resultados: [] } (429 traz retryAfter).
   */
  static async buscar(query, options = {}) {
    const params = new URLSearchParams({ q: String(query ?? '') });
    if (options.limit !== undefined) {
      const limit = Math.trunc(Number(options.limit));
      if (Number.isFinite(limit)) {
        params.set('limit', String(Math.min(200, Math.max(1, limit))));
      }
    }
    const out = await this.#getJson(`/api/icons/search?${params.toString()}`, options);
    if (out && out.ok === false && out.resultados === undefined) out.resultados = [];
    return out;
  }

  /**
   * GET /api/icons/info?name={slug}
   * @returns {Promise<object>} corpo da API; em erro, { ok: false, status }.
   */
  static async getInfo(slug, options = {}) {
    const params = new URLSearchParams({ name: cleanSlug(slug) });
    return this.#getJson(`/api/icons/info?${params.toString()}`, options);
  }
}

export default IconsPro;
