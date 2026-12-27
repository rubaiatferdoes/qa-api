import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

/**
 * The ONE place settings are read. Loads `.env` from the project root
 * (never a second `.env` here), then the process environment wins.
 * Nothing is required at import time, so the framework self-tests run
 * without a `.env`; a real run calls `assertConfigured()` first.
 */
const here = path.dirname(fileURLToPath(import.meta.url));
export const PROJECT_ROOT = path.resolve(here, '../../..');
dotenv.config({ path: path.join(PROJECT_ROOT, '.env'), quiet: true });

const read = (name: string): string => (process.env[name] ?? '').trim();
const flag = (name: string, fallback: boolean): boolean => {
  const value = read(name).toLowerCase();
  return value === '' ? fallback : value === 'true';
};

export type AuthType = 'none' | 'api_key' | 'login' | 'client_credentials';
export type TestUser = 'A' | 'B';
export type DbAccess = 'none' | 'readonly';

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return '';
  }
}

const apiUrl = read('TEST_ENV_API_URL');
const swaggerUrl = read('TEST_ENV_SWAGGER_URL');
const tokenUrl = read('QA_AUTH_TOKEN_URL');
const listedHosts = read('QA_ALLOWED_HOSTS')
  .split(',')
  .map((h) => h.trim().toLowerCase())
  .filter((h) => h.length > 0);
/** Extra services: every TEST_ENV_API_URL_<NAME> that is set, by variable name. */
const apiUrls: Record<string, string> = Object.fromEntries(
  Object.keys(process.env)
    .filter((name) => /^TEST_ENV_API_URL_[A-Z0-9_]+$/.test(name) && read(name) !== '')
    .map((name) => [name, read(name)]),
);
const derivedHosts = [
  ...new Set([apiUrl, swaggerUrl, tokenUrl, ...Object.values(apiUrls)].map(hostOf).filter((h) => h.length > 0)),
];
const envName = read('QA_ENV_NAME');
const isProduction = /prod/i.test(envName);
const prefix = read('QA_API_TOKEN_PREFIX');

export const ENV = {
  envName,
  isProduction,
  allowProduction: flag('QA_ALLOW_PRODUCTION', false),
  apiUrl,
  apiUrls,
  swaggerUrl,
  swaggerFile: read('TEST_ENV_SWAGGER_FILE'),
  allowedHosts: listedHosts.length > 0 ? listedHosts : derivedHosts,
  ignoreHttpsErrors: flag('QA_IGNORE_HTTPS_ERRORS', true),
  dataPrefix: read('QA_DATA_PREFIX') || 'qa-',
  users: {
    A: { user: read('QA_TENANT_A_USER'), password: read('QA_TENANT_A_PASSWORD') },
    B: { user: read('QA_TENANT_B_USER'), password: read('QA_TENANT_B_PASSWORD') },
  },
  auth: {
    type: (read('QA_AUTH_TYPE') || 'none').toLowerCase() as AuthType,
    header: read('QA_API_TOKEN_HEADER') || 'Authorization',
    // "Bearer" in .env becomes "Bearer " on the wire; an empty prefix stays empty
    prefix: prefix === '' ? (process.env.QA_API_TOKEN_PREFIX === undefined ? 'Bearer ' : '') : `${prefix} `,
    apiToken: read('QA_API_TOKEN'),
    tokenUrl,
    clientId: read('QA_AUTH_CLIENT_ID'),
    clientSecret: read('QA_AUTH_CLIENT_SECRET'),
    scope: read('QA_AUTH_SCOPE'),
    loginFormat: (read('QA_AUTH_LOGIN_FORMAT') || 'json').toLowerCase(),
    userField: read('QA_AUTH_USER_FIELD') || 'username',
    passwordField: read('QA_AUTH_PASSWORD_FIELD') || 'password',
    tokenField: read('QA_AUTH_TOKEN_FIELD'),
    // login only — extra fields sent with the login, as a query string ("client_id=x&grant_type=password")
    loginExtra: Object.fromEntries(new URLSearchParams(read('QA_AUTH_LOGIN_EXTRA'))),
  },
  /** Headers sent on every API call: "Name: value; Name2: value2" (QA_API_EXTRA_HEADERS). */
  extraHeaders: Object.fromEntries(
    read('QA_API_EXTRA_HEADERS')
      .split(';')
      .map((pair) => pair.split(':'))
      .filter((parts) => parts.length >= 2 && parts[0].trim() !== '')
      .map(([name, ...rest]) => [name.trim(), rest.join(':').trim()]),
  ) as Record<string, string>,
  db: {
    access: (read('DB_ACCESS') || 'none').toLowerCase() as DbAccess,
    type: read('DB_TYPE').toLowerCase(),
    host: read('DB_HOST'),
    port: Number(read('DB_PORT')) || undefined,
    name: read('DB_NAME'),
    schema: read('DB_SCHEMA'),
    user: read('DB_READONLY_USER'),
    password: read('DB_READONLY_PASSWORD'),
    ssl: flag('DB_SSL', false),
    cleanupApproved: flag('DB_CLEANUP_APPROVED', false),
    cleanupUser: read('DB_CLEANUP_USER'),
    cleanupPassword: read('DB_CLEANUP_PASSWORD'),
  },
  get dbEnabled(): boolean {
    return this.db.access === 'readonly' && this.db.type !== '' && this.db.host !== '';
  },
} as const;

/**
 * The base URL behind an endpoint's `base_url_var` (endpoint inventory): TEST_ENV_API_URL by default,
 * or an extra service's TEST_ENV_API_URL_<NAME>. Throws, naming the variable, when it is not set.
 */
export function apiUrlFor(variable: string = 'TEST_ENV_API_URL'): string {
  const url = variable === 'TEST_ENV_API_URL' ? ENV.apiUrl : ENV.apiUrls[variable];
  if (!url) throw new Error(`${variable} is not set in .env — the base URL of this service`);
  return url;
}

/** True when a user's credentials are set (user B is optional). */
export function userConfigured(user: TestUser): boolean {
  return ENV.users[user].user !== '' && ENV.users[user].password !== '';
}

/** Call before a real run: names every missing REQUIRED setting at once. */
export function assertConfigured(): void {
  const missing: string[] = [];
  if (!ENV.apiUrl) missing.push('TEST_ENV_API_URL');
  const needs: Record<AuthType, string[]> = {
    none: [],
    api_key: ['QA_API_TOKEN'],
    login: ['QA_AUTH_TOKEN_URL', 'QA_TENANT_A_USER', 'QA_TENANT_A_PASSWORD'],
    client_credentials: ['QA_AUTH_TOKEN_URL', 'QA_AUTH_CLIENT_ID', 'QA_AUTH_CLIENT_SECRET'],
  };
  if (!(ENV.auth.type in needs)) missing.push(`QA_AUTH_TYPE (got "${ENV.auth.type}")`);
  else missing.push(...needs[ENV.auth.type].filter((name) => read(name) === ''));
  if (missing.length > 0) {
    throw new Error(`Missing settings in .env: ${missing.join(', ')} (see .env.example)`);
  }
  if (ENV.isProduction && !ENV.allowProduction) {
    throw new Error(`QA_ENV_NAME="${ENV.envName}" looks like production — refused (QA_ALLOW_PRODUCTION is not true)`);
  }
}

/**
 * The host guard (CLAUDE.md §1): a URL whose host is not allowed is refused.
 * A leading "." entry allows subdomains (".test.example.com").
 */
export function isAllowedUrl(url: string, allowed: readonly string[] = ENV.allowedHosts): boolean {
  const host = hostOf(url);
  if (!host) return false;
  return allowed.some((entry) => host === entry || (entry.startsWith('.') && host.endsWith(entry)));
}

export function assertAllowedUrl(url: string, allowed: readonly string[] = ENV.allowedHosts): void {
  if (!isAllowedUrl(url, allowed)) {
    throw new Error(
      `Host "${hostOf(url) || '?'}" is not in QA_ALLOWED_HOSTS (${allowed.join(', ') || 'empty'}) — request refused`,
    );
  }
}

/** On an explicitly allowed production environment only reads may run. */
export function assertMethodAllowed(method: string, production: boolean = ENV.isProduction): void {
  if (production && method.toUpperCase() !== 'GET' && method.toUpperCase() !== 'HEAD') {
    throw new Error(`${method.toUpperCase()} refused: QA_ENV_NAME is a production environment — only GET may run`);
  }
}

/**
 * Masks every secret in a text before it reaches a report: JWTs / bearer tokens, and the configured
 * passwords, client secret and API token. Used on errors thrown by the HTTP client, whose message
 * echoes the request headers (CLAUDE.md §1).
 */
export function scrubSecrets(text: string): string {
  let out = text.replace(/eyJ[\w-]{10,}\.[\w-]{10,}\.[\w-]*/g, (jwt) => mask(jwt));
  out = out.replace(/(authorization:\s*\S+\s+)(\S+)/gi, (_m, head: string, value: string) => `${head}${mask(value)}`);
  const secrets = [ENV.users.A.password, ENV.users.B.password, ENV.auth.clientSecret, ENV.auth.apiToken];
  for (const secret of secrets.filter((s) => s.length >= 4)) out = out.split(secret).join('***');
  return out;
}

/** `eyJ...a1b2` — the only form a secret may take in any message. */
export function mask(secret: string | undefined): string {
  if (!secret) return '(empty)';
  return secret.length > 10 ? `${secret.slice(0, 3)}...${secret.slice(-4)}` : '***';
}
