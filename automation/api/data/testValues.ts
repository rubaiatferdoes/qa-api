import { ENV } from '../../framework/index.js';
import type { TestData } from '../../framework/index.js';

/**
 * Fills what the framework leaves in test data (test-data/README.md, F-1). A placeholder that cannot
 * be filled throws, naming the variable — the literal text is never sent.
 *   {env:QA_TENANT_A_USER} · {env:QA_API_EXTRA_HEADERS:<Header>} · {runtime:token-of-user-A}
 *   {"prefix", "body"} → prefix + body (DAT-028) · {"source", "transform"} → the DAT-008 tamper
 */

const ENV_VALUES: Record<string, () => string> = {
  QA_TENANT_A_USER: () => ENV.users.A.user,
  QA_TENANT_B_USER: () => ENV.users.B.user,
};

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function envValue(spec: string): string {
  const [variable = '', header] = spec.split(':');
  if (variable === 'QA_API_EXTRA_HEADERS' && header !== undefined) {
    const value = Object.entries(ENV.extraHeaders).find(([key]) => key.toLowerCase() === header.toLowerCase())?.[1];
    if (!value) throw new Error(`QA_API_EXTRA_HEADERS has no "${header}" entry in .env (needed by the test data)`);
    return value;
  }
  const read = ENV_VALUES[variable];
  if (!read) throw new Error(`Test data placeholder {env:${spec}} is not supported by automation/api/data/testValues.ts`);
  const value = read();
  if (!value) throw new Error(`${variable} is not set in .env (needed by the test data)`);
  return value;
}

function runtimeValue(name: string, token: string | undefined): string {
  if (name !== 'token-of-user-A') throw new Error(`Test data placeholder {runtime:${name}} is not supported`);
  if (!token) throw new Error('User A has no token (QA_AUTH_TYPE=none?) — {runtime:token-of-user-A} cannot be filled');
  return token;
}

function fill(value: unknown, token: string | undefined): unknown {
  if (Array.isArray(value)) return value.map((item) => fill(item, token));
  if (isRecord(value)) return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, fill(v, token)]));
  if (typeof value !== 'string') return value;
  const env = /^\{env:([^}]+)\}$/.exec(value);
  if (env) return envValue(env[1] ?? '');
  const runtime = /^\{runtime:([^}]+)\}$/.exec(value);
  return runtime ? runtimeValue(runtime[1] ?? '', token) : value;
}

/** DAT-008: "replace the last 5 characters with different characters" — same length, wrong signature. */
function withLastFiveCharactersChanged(token: string): string {
  return `${token.slice(0, -5)}${[...token.slice(-5)].map((c) => (c === 'A' ? 'B' : 'A')).join('')}`;
}

function filled(dat: TestData, datId: string, token: string | undefined): unknown {
  const value = fill(dat.value<unknown>(datId), token);
  if (isRecord(value) && 'prefix' in value && 'body' in value) return `${String(value.prefix)}${String(value.body)}`;
  if (!isRecord(value) || !('source' in value && 'transform' in value)) return value;
  if (!/last 5 characters/.test(String(value.transform))) throw new Error(`${datId}: unknown transform "${String(value.transform)}"`);
  return `${ENV.auth.prefix}${withLastFiveCharactersChanged(String(value.source))}`;
}

/** A text record, filled: a user name, a header value, a field name. */
export function dataText(dat: TestData, datId: string, token?: string): string {
  const value = filled(dat, datId, token);
  if (typeof value !== 'string') throw new Error(`${datId} must be text (got ${JSON.stringify(value)})`);
  return value;
}

/** A header record, filled. `null` = leave the header out. */
export function dataHeader(dat: TestData, datId: string, token?: string): string | null {
  return dat.value<unknown>(datId) === null ? null : dataText(dat, datId, token);
}

/** A record that changes several request fields at once (DAT-009), filled. */
export function dataFields(dat: TestData, datId: string, token?: string): Record<string, string | null> {
  return filled(dat, datId, token) as Record<string, string | null>;
}

/** Every key in a JSON body, at any depth. */
export function fieldNamesIn(body: unknown): string[] {
  if (Array.isArray(body)) return body.flatMap(fieldNamesIn);
  return isRecord(body) ? Object.entries(body).flatMap(([key, value]) => [key, ...fieldNamesIn(value)]) : [];
}

/** Every text value in a JSON body, at any depth. */
export function textValuesIn(body: unknown): string[] {
  if (typeof body === 'string') return [body];
  if (Array.isArray(body)) return body.flatMap(textValuesIn);
  return isRecord(body) ? Object.values(body).flatMap(textValuesIn) : [];
}
