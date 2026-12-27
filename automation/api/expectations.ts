import { expect, expectNot5xx } from '../framework/index.js';
import type { ApiResponse } from '../framework/index.js';

const LEAKS: ReadonlyArray<[string, RegExp]> = [
  ['a stack trace', /\bat [\w.$<>]+\(.*:\d+\)|\bin .+:line \d+|Traceback \(most recent call last\)|\.(java|cs|py|js|ts):\d+/i],
  ['SQL text or a SQL error', /SQLSTATE|ORA-\d{5}|SQL syntax|\bSELECT\b[\s\S]+\bFROM\b|SqlException|PSQLException/i],
  ['a server file path', /[A-Za-z]:\\\\?[\w$]|\/(usr|var|home|opt|srv)\/\w/],
];

/** CLAUDE.md §3: a 5xx is always a bug. */
export function expectNoServerError(response: ApiResponse<unknown>): void {
  expectNot5xx(response);
}

/** No stack trace, SQL or server file path in the body — the echo of the values that were sent is ignored. */
export function expectNoTechnicalDetails(response: ApiResponse<unknown>, sentValues: readonly string[] = []): void {
  const echoes = sentValues.flatMap((value) => [value, encodeURIComponent(value)]).filter((value) => value.length > 0);
  const body = echoes.reduce((text, echo) => text.split(echo).join(''), response.rawText);
  for (const [what, pattern] of LEAKS) {
    expect(pattern.exec(body)?.[0] ?? '', `the body must not show ${what}`).toBe('');
  }
}
