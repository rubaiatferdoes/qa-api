import type { APIRequestContext } from '@playwright/test';
import { ENV, assertAllowedUrl, mask, scrubSecrets, userConfigured } from '../config/env.js';
import type { TestUser } from '../config/env.js';

/**
 * The ONE place a token is fetched (same logic as scripts/get_api_token.py).
 *   none               → undefined (no header is sent)
 *   api_key            → QA_API_TOKEN
 *   login              → POST the user's QA_TENANT_<A|B>_USER / _PASSWORD to QA_AUTH_TOKEN_URL
 *   client_credentials → POST grant_type=client_credentials (form) with id, secret, scope
 * Cached per worker and user until ~30 s before `expires_in`. Never written
 * to a file, log or report; masked in every message.
 */
const DEFAULT_FIELDS = ['access_token', 'id_token', 'token', 'jwt', 'accessToken', 'idToken'];
const cache = new Map<string, { token: string; until: number }>();

function pick(body: unknown, field: string): string | undefined {
  if (typeof body !== 'object' || body === null) return undefined;
  if (field) {
    let node: unknown = body;
    for (const part of field.split('.')) {
      node = typeof node === 'object' && node !== null ? (node as Record<string, unknown>)[part] : undefined;
    }
    return typeof node === 'string' ? node : undefined;
  }
  const record = body as Record<string, unknown>;
  for (const key of DEFAULT_FIELDS) {
    if (typeof record[key] === 'string') return record[key] as string;
  }
  for (const value of Object.values(record)) {
    const nested = typeof value === 'object' && value !== null ? pick(value, '') : undefined;
    if (nested) return nested;
  }
  return undefined;
}

export async function getApiToken(request: APIRequestContext, user: TestUser = 'A'): Promise<string | undefined> {
  const auth = ENV.auth;
  if (auth.type === 'none') return undefined;
  if (auth.type === 'api_key') {
    if (!auth.apiToken) throw new Error('QA_AUTH_TYPE=api_key but QA_API_TOKEN is empty');
    return auth.apiToken;
  }

  const key = `${auth.type}:${user}`;
  const hit = cache.get(key);
  if (hit && hit.until > Date.now()) return hit.token;

  if (!auth.tokenUrl) throw new Error(`QA_AUTH_TYPE=${auth.type} but QA_AUTH_TOKEN_URL is empty`);
  assertAllowedUrl(auth.tokenUrl);

  let response;
  if (auth.type === 'login') {
    if (!userConfigured(user)) throw new Error(`User ${user} is not configured (QA_TENANT_${user}_USER / _PASSWORD)`);
    const credentials = {
      ...auth.loginExtra,
      [auth.userField]: ENV.users[user].user,
      [auth.passwordField]: ENV.users[user].password,
    };
    response = await safePost(() =>
      auth.loginFormat === 'form'
        ? request.post(auth.tokenUrl, { form: credentials })
        : request.post(auth.tokenUrl, { data: credentials }),
    );
  } else if (auth.type === 'client_credentials') {
    const form: Record<string, string> = {
      grant_type: 'client_credentials',
      client_id: auth.clientId,
      client_secret: auth.clientSecret,
    };
    if (auth.scope) form.scope = auth.scope;
    response = await safePost(() => request.post(auth.tokenUrl, { form }));
  } else {
    throw new Error(`QA_AUTH_TYPE=${String(auth.type)} is not none, api_key, login or client_credentials`);
  }

  if (!response.ok()) {
    throw new Error(`Token endpoint answered HTTP ${response.status()} for user ${user}`);
  }
  const text = await response.text();
  let body: unknown = {};
  try {
    body = text ? JSON.parse(text) : {};
  } catch {
    body = /^\S+$/.test(text.trim()) ? { token: text.trim() } : {};
  }
  let token = pick(body, auth.tokenField);
  if (!token) {
    const header = response.headers()['authorization'];
    token = header ? header.split(' ').pop() : undefined;
  }
  if (!token) throw new Error('The token endpoint answered, but no token was found (set QA_AUTH_TOKEN_FIELD)');

  const expiresIn = typeof body === 'object' && body !== null ? Number((body as Record<string, unknown>).expires_in) : NaN;
  const lifetimeMs = Number.isFinite(expiresIn) && expiresIn > 60 ? (expiresIn - 30) * 1000 : 10 * 60_000;
  cache.set(key, { token, until: Date.now() + lifetimeMs });
  return token;
}

/** A login call whose network error never shows the password or a token (CLAUDE.md §1). */
async function safePost<T>(call: () => Promise<T>): Promise<T> {
  try {
    return await call();
  } catch (error) {
    throw new Error(`Token endpoint unreachable: ${scrubSecrets(String((error as Error).message ?? error))}`);
  }
}

/** For log lines: which token a test used, masked. */
export function describeToken(token: string | undefined): string {
  return token ? mask(token) : '(no token)';
}
