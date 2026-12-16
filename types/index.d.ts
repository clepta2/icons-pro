export interface IconInfo {
  title: string;
  slug: string;
  hex: string;
  source?: string;
  url: string;
}

export interface IconsProConfig {
  /** Override opcional do host; padrão é o Worker Cloudflare publicado. */
  baseUrl?: string;
  /** Implementação opcional de fetch (testes/ambientes sem fetch global). */
  fetch?: typeof fetch;
}

export interface RequestOptions {
  signal?: AbortSignal;
  fetch?: typeof fetch;
}

export interface IconUrlOptions {
  /** Hex com ou sem '#'. */
  color?: string;
  /** Hex com ou sem '#'. */
  bg?: string;
  theme?: string;
}

export interface ErrorResult {
  ok: false;
  /** Status HTTP; 0 para erro de rede/ambiente. */
  status: number;
  error?: string;
  /** Valor do header Retry-After, presente em respostas 429. */
  retryAfter?: string;
}

export class IconsPro {
  static baseUrl: string;
  static configure(config?: IconsProConfig): void;
  static reset(): void;
  static getIconUrl(slug: string, options?: IconUrlOptions): string;
  static health(
    options?: RequestOptions,
  ): Promise<{ ok: boolean; [key: string]: unknown } | ErrorResult>;
  static buscar(
    query: string,
    options?: RequestOptions & { limit?: number },
  ): Promise<
    | { ok: boolean; total: number; resultados: IconInfo[] }
    | (ErrorResult & { resultados: IconInfo[] })
  >;
  static getInfo(
    slug: string,
    options?: RequestOptions,
  ): Promise<{ ok: boolean; icone: IconInfo } | ErrorResult>;
}

export default IconsPro;
