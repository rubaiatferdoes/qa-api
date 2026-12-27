import type { APIRequestContext } from '@playwright/test';
import { ENV, assertAllowedUrl, assertMethodAllowed, scrubSecrets } from '../config/env.js';
import type { ApiResponse } from '../types/api.js';
import type { CleanupRegistry } from '../fixtures/cleanup.js';

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'HEAD' | 'OPTIONS';

/**
 * Per-call auth control. Default: the client's own token. `token` sends
 * another one; `authorizationHeader` sends the EXACT header value an
 * auth-failure test needs — `null` omits the header entirely.
 */
export interface AuthOverride {
  readonly token?: string;
  readonly authorizationHeader?: string | null;
}

export interface RequestOptions extends AuthOverride {
  readonly pathParams?: Record<string, string | number>;
  readonly query?: Record<string, string | number | boolean>;
  readonly headers?: Record<string, string>;
  /** JSON body (default) — or a raw string with an explicit Content-Type header. */
  readonly body?: unknown;
  readonly form?: Record<string, string>;
}

export interface ClientOptions {
  readonly token?: string;
  readonly cleanup?: CleanupRegistry;
  /** Framework self-tests only: the hosts allowed for this client. A real run uses QA_ALLOWED_HOSTS. */
  readonly allowedHostsForSelfTest?: readonly string[];
}

/**
 * WHERE/HOW every API call goes out: the host guard, the production guard,
 * auth headers, path parameters, JSON parsing and a typed envelope. No
 * `expect()` here — assertions are the tests' job (api-automation-standards).
 * Resource clients in `automation/api/clients/` extend this, one method per
 * business action.
 */
export class BaseClient {
  constructor(
    protected readonly request: APIRequestContext,
    protected readonly baseUrl: string = ENV.apiUrl,
    protected readonly options: ClientOptions = {},
  ) {
    if (!baseUrl) throw new Error('No API base URL — set TEST_ENV_API_URL in .env');
  }

  /** The same client sending another user's token (or none). */
  withToken(token: string | undefined): this {
    const Ctor = this.constructor as new (r: APIRequestContext, b: string, o: ClientOptions) => this;
    return new Ctor(this.request, this.baseUrl, { ...this.options, token });
  }

  protected get cleanup(): CleanupRegistry | undefined {
    return this.options.cleanup;
  }

  protected buildUrl(path: string, opts?: RequestOptions): string {
    let filled = path;
    for (const [name, value] of Object.entries(opts?.pathParams ?? {})) {
      filled = filled.replace(`{${name}}`, encodeURIComponent(String(value)));
    }
    if (/\{[^}]+\}/.test(filled)) {
      throw new Error(`Path parameter missing in "${filled}"`);
    }
    const url = new URL(filled.replace(/^\//, ''), `${this.baseUrl.replace(/\/$/, '')}/`);
    for (const [key, value] of Object.entries(opts?.query ?? {})) {
      url.searchParams.set(key, String(value));
    }
    return url.toString();
  }

  private buildHeaders(opts?: RequestOptions): Record<string, string> {
    const headers: Record<string, string> = { Accept: 'application/json', ...ENV.extraHeaders, ...opts?.headers };
    const name = ENV.auth.header;
    if (opts?.authorizationHeader !== undefined) {
      if (opts.authorizationHeader !== null) headers[name] = opts.authorizationHeader;
      return headers;
    }
    const token = opts?.token ?? this.options.token;
    if (token) headers[name] = `${ENV.auth.prefix}${token}`;
    return headers;
  }

  /** Every call goes through here. */
  async send<T = unknown>(method: HttpMethod, path: string, opts?: RequestOptions): Promise<ApiResponse<T>> {
    if (ENV.isProduction && !ENV.allowProduction) {
      throw new Error(`QA_ENV_NAME="${ENV.envName}" looks like production — refused`);
    }
    assertMethodAllowed(method);
    const url = this.buildUrl(path, opts);
    assertAllowedUrl(url, this.options.allowedHostsForSelfTest ?? ENV.allowedHosts);
    const headers = this.buildHeaders(opts);
    const hasJson = opts?.body !== undefined && typeof opts.body !== 'string';
    if (hasJson && !Object.keys(headers).some((h) => h.toLowerCase() === 'content-type')) {
      headers['Content-Type'] = 'application/json';
    }
    let response;
    try {
      response = await this.request.fetch(url, {
        method,
        headers,
        data: opts?.body,
        form: opts?.form,
        failOnStatusCode: false,
      });
    } catch (error) {
      // The HTTP client's error echoes every request header, the bearer token included — never let it
      // reach a report unmasked (CLAUDE.md §1). The request never got an answer: a network-level failure.
      throw new Error(`Request failed before any answer (${method} ${path}): ${scrubSecrets(String((error as Error).message ?? error))}`);
    }
    const rawText = await response.text();
    let body: T;
    try {
      body = rawText.length > 0 ? (JSON.parse(rawText) as T) : (undefined as T);
    } catch {
      body = rawText as unknown as T;
    }
    return { status: response.status(), ok: response.ok(), headers: response.headers(), body, rawText };
  }

  protected get<T>(path: string, opts?: RequestOptions): Promise<ApiResponse<T>> {
    return this.send<T>('GET', path, opts);
  }

  protected post<T>(path: string, body?: unknown, opts?: RequestOptions): Promise<ApiResponse<T>> {
    return this.send<T>('POST', path, { ...opts, body });
  }

  protected put<T>(path: string, body?: unknown, opts?: RequestOptions): Promise<ApiResponse<T>> {
    return this.send<T>('PUT', path, { ...opts, body });
  }

  protected patch<T>(path: string, body?: unknown, opts?: RequestOptions): Promise<ApiResponse<T>> {
    return this.send<T>('PATCH', path, { ...opts, body });
  }

  protected delete<T>(path: string, opts?: RequestOptions): Promise<ApiResponse<T>> {
    return this.send<T>('DELETE', path, opts);
  }
}
