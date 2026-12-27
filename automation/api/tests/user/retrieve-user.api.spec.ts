/**
 * EP-001 GET /User/RetrieveByUserName/{userName} — Sentinel service, Swagger tag "User".
 * Manual cases: test-cases/user/ (base request in its README). Approved by the user WITHOUT review.
 * The contract is a DRAFT from Postman (Q-006): only 200 (itself Q-001) and 401 are documented, so
 * expectContract runs only where 200 or 401 is expected. Not automated: TC-008, TC-011 (draft, no user B).
 */
import { expectContract } from '../../../framework/index.js';
import { dataFields, dataHeader, dataText, fieldNamesIn, textValuesIn } from '../../data/testValues.js';
import { expectNoServerError, expectNoTechnicalDetails } from '../../expectations.js';
import { expect, test } from '../../fixtures.js';

test.describe("[TC-001] Get user A's own profile with a valid token and all headers", () => {
  // Not confirmed yet: success is 200 with user A's profile as JSON; there is no response schema (Q-001)
  test("[TC-001] get user A's own profile with a valid token and all headers", { tag: ['@EP-001', '@SC-001', '@P0', '@positive', '@User', '@smoke'] }, async ({ userClient, dat }) => {
    // Ask for user A's own user name (DAT-001) with the five fixed headers
    const userName = dataText(dat, 'DAT-001');
    const response = await userClient.retrieveUser(userName);
    const got = `got ${response.status}: ${response.rawText.slice(0, 200)}`;
    const isOneObject = typeof response.body === 'object' && response.body !== null && !Array.isArray(response.body);
    const texts = textValuesIn(response.body).map((text) => text.toLowerCase());

    expect(response.status, `expected 200 — ASSUMPTION — verify (Q-001) (${got})`).toBe(200);
    expectContract(response, 'EP-001');
    expect(response.headers['content-type'] ?? '', 'Content-Type should be JSON — ASSUMPTION — verify (Q-001)').toContain('json');
    expect(isOneObject, `the body should be one JSON object (one user, not a list) — ASSUMPTION — verify (Q-001) (${got})`).toBe(true);
    expect(texts, 'the body should describe the user that was sent — ASSUMPTION — verify (Q-001)').toContain(userName.toLowerCase());
    expectNoServerError(response);
  });
});

/** Finding F-5: the HTTP client refused a non-Latin-1 header before sending — the row is skipped, never passed. */
function skipWhenHeaderRefused(error: Error): never {
  const firstLine = error.message.split('\n')[0];
  test.skip(/invalid character in header|ERR_INVALID_CHAR/i.test(error.message), `Not executed (finding F-5): the HTTP client refused the header before sending — ${firstLine}`);
  throw error;
}

test.describe('[TC-002] Missing, empty, malformed or invalid token is rejected with 401', () => {
  const rows = [
    { row: 1, change: 'no Authorization header at all', dat: 'DAT-003' },
    { row: 2, change: 'empty token ("Bearer ")', dat: 'DAT-004' },
    { row: 3, change: 'malformed token "abc"', dat: 'DAT-005' },
    { row: 4, change: 'malformed token with two parts instead of three', dat: 'DAT-006' },
    { row: 5, change: 'malformed token with spaces and unicode', dat: 'DAT-007' },
    { row: 6, change: "user A's real token with its last 5 characters changed", dat: 'DAT-008' },
  ];

  for (const row of rows) {
    // 401 for a missing or invalid Bearer token is documented; the contract itself is a draft (Q-006)
    test(`[TC-002] row ${row.row} — ${row.change}`, { tag: ['@EP-001', '@SC-002', '@P1', '@authentication', '@User'] }, async ({ userClient, dat, token }) => {
      // Ask for user A's own user name with the row's Authorization value
      const userName = dataText(dat, 'DAT-001');
      const authorizationHeader = dataHeader(dat, row.dat, token);
      const response = await userClient.retrieveUser(userName, { authorizationHeader }).catch(skipWhenHeaderRefused);

      expect(response.status, `expected 401 — documented 401 of EP-001 (got ${response.status}: ${response.rawText.slice(0, 200)})`).toBe(401);
      expectContract(response, 'EP-001');
      expect(response.rawText.toLowerCase().includes(userName.toLowerCase()), "the body must not contain the user's data (their user name was found)").toBe(false);
      expectNoTechnicalDetails(response, [userName]);
      expectNoServerError(response);
    });
  }

  // 401 for a missing or invalid Bearer token is documented; the contract itself is a draft (Q-006)
  test('[TC-002] row 7 — no Authorization header, real token in the URL as access_token', { tag: ['@EP-001', '@SC-002', '@P1', '@authentication', '@User'] }, async ({ userClient, dat, token }) => {
    // Leave the Authorization header out and put user A's real token in the URL (DAT-009)
    const userName = dataText(dat, 'DAT-001');
    const change = dataFields(dat, 'DAT-009', token);
    const options = { authorizationHeader: change['headers.Authorization'], query: { access_token: String(change['query.access_token']) } };
    const response = await userClient.retrieveUser(userName, options).catch(skipWhenHeaderRefused);

    expect(response.status, `expected 401 — documented 401 of EP-001 (got ${response.status}: ${response.rawText.slice(0, 200)})`).toBe(401);
    expectContract(response, 'EP-001');
    expect(response.rawText.toLowerCase().includes(userName.toLowerCase()), "the body must not contain the user's data (their user name was found)").toBe(false);
    expectNoTechnicalDetails(response, [userName]);
    expectNoServerError(response);
  });
});

test.describe('[TC-003] Request with one required header missing is rejected', () => {
  const rows = [
    { row: 1, change: 'X-App-Id left out', header: 'X-App-Id', dat: 'DAT-010' },
    { row: 2, change: 'X-Function-Id left out', header: 'X-Function-Id', dat: 'DAT-011' },
    { row: 3, change: 'X-Function-Name left out', header: 'X-Function-Name', dat: 'DAT-012' },
    { row: 4, change: 'X-User-Id left out', header: 'X-User-Id', dat: 'DAT-013' },
    { row: 5, change: 'branchId left out', header: 'branchId', dat: 'DAT-014' },
  ];

  for (const row of rows) {
    // Not confirmed yet: what a missing custom header gives — 400 is assumed (Q-003)
    test(`[TC-003] row ${row.row} — ${row.change}`, { tag: ['@EP-001', '@SC-003', '@P2', '@negative', '@User'] }, async ({ userClient, dat }) => {
      // A header that is also in QA_API_EXTRA_HEADERS cannot be left out — the row would test the wrong thing
      test.skip(userClient.alwaysSends(row.header), `Not executed: ${row.header} is also in QA_API_EXTRA_HEADERS, and the framework (BaseClient) always sends it — the header cannot be left out (framework gap)`);

      // Ask for user A's own user name with the row's header left out
      const userName = dataText(dat, 'DAT-001');
      const response = await userClient.retrieveUser(userName, { headers: { [row.header]: dataHeader(dat, row.dat) } });

      expect(response.status, `expected 400 — ASSUMPTION — verify (Q-003) (got ${response.status}: ${response.rawText.slice(0, 200)})`).toBe(400);
      expect(response.rawText.toLowerCase().includes(userName.toLowerCase()), "the body must not contain the user's data (their user name was found)").toBe(false);
      expectNoTechnicalDetails(response, [userName]);
      expectNoServerError(response);
    });
  }
});

test.describe('[TC-004] Request with a wrong value in a required header is rejected', () => {
  const rows = [
    { row: 1, change: "X-App-Id set to the main API's value from QA_API_EXTRA_HEADERS", header: 'X-App-Id', dat: 'DAT-015' },
    { row: 2, change: 'X-Function-Id set to an unknown function id', header: 'X-Function-Id', dat: 'DAT-016' },
    { row: 3, change: 'X-Function-Name set to an unknown function name', header: 'X-Function-Name', dat: 'DAT-017' },
  ];

  for (const row of rows) {
    // Not confirmed yet: whether the service checks these headers, and which status a wrong value gives (Q-003)
    test(`[TC-004] row ${row.row} — ${row.change}`, { tag: ['@EP-001', '@SC-004', '@P2', '@negative', '@User'] }, async ({ userClient, dat }) => {
      // Ask for user A's own user name with the row's wrong header value
      const userName = dataText(dat, 'DAT-001');
      const response = await userClient.retrieveUser(userName, { headers: { [row.header]: dataHeader(dat, row.dat) } });

      expect([400, 403], `expected one of 400 / 403 — ASSUMPTION — verify (Q-003) (got ${response.status}: ${response.rawText.slice(0, 200)})`).toContain(response.status);
      expect(response.rawText.toLowerCase().includes(userName.toLowerCase()), "the body must not contain the user's data (their user name was found)").toBe(false);
      expectNoTechnicalDetails(response, [userName]);
      expectNoServerError(response);
    });
  }
});

test.describe('[TC-005] Unknown user name returns not found', () => {
  // Not confirmed yet: an unknown user name gives 404 — it may be 200 with an empty body (Q-005)
  test('[TC-005] unknown user name returns not found', { tag: ['@EP-001', '@SC-005', '@P2', '@not-found', '@User'] }, async ({ userClient, dat }) => {
    // Ask for a made-up qa- user name that cannot exist (DAT-018)
    const response = await userClient.retrieveUser(dataText(dat, 'DAT-018'));
    const ownUserName = dataText(dat, 'DAT-001');

    expect(response.status, `expected 404 — ASSUMPTION — verify (Q-005) (got ${response.status}: ${response.rawText.slice(0, 200)})`).toBe(404);
    expect(response.rawText.toLowerCase().includes(ownUserName.toLowerCase()), "the body must not contain the user's data (their user name was found)").toBe(false);
    expectNoServerError(response);
  });
});

test.describe('[TC-006] Invalid user name shapes are rejected', () => {
  const rows = [
    { row: 1, change: 'a single space', dat: 'DAT-019' },
    { row: 2, change: 'a single dot', dat: 'DAT-020' },
    { row: 3, change: 'a name with a slash', dat: 'DAT-021' },
    { row: 4, change: 'a name with non-ASCII letters', dat: 'DAT-022' },
  ];

  for (const row of rows) {
    // Not confirmed yet: no format is documented for userName, so 400 vs 404 is open (Q-005)
    test(`[TC-006] row ${row.row} — user name is ${row.change}`, { tag: ['@EP-001', '@SC-006', '@P2', '@negative', '@User'] }, async ({ userClient, dat }) => {
      // Finding F-2: URL normalisation can drop a "." path segment — then the row is not executed
      const userName = dataText(dat, row.dat);
      const pathSent = userClient.pathSentFor(userName);
      test.skip(!pathSent.endsWith(`/${encodeURIComponent(userName)}`), `Not executed (finding F-2): the user name "${userName}" was removed by URL normalisation; the request would go to ${pathSent}`);

      // Ask for the row's user name
      const response = await userClient.retrieveUser(userName);
      const ownUserName = dataText(dat, 'DAT-001');

      expect([400, 404], `expected one of 400 / 404 — ASSUMPTION — verify (Q-005) (got ${response.status}: ${response.rawText.slice(0, 200)})`).toContain(response.status);
      expect(response.rawText.toLowerCase().includes(ownUserName.toLowerCase()), "the body must not contain the user's data (their user name was found)").toBe(false);
      expectNoTechnicalDetails(response, [userName]);
      expectNoServerError(response);
    });
  }
});

test.describe('[TC-007] Injection and oversized user name never cause a server error', () => {
  const rows = [
    { row: 1, change: `SQL injection "' OR '1'='1"`, dat: 'DAT-023', expect: [400, 404] },
    { row: 2, change: 'SQL injection "DROP TABLE"', dat: 'DAT-024', expect: [400, 404] },
    { row: 3, change: 'a script tag', dat: 'DAT-025', expect: [400, 404] },
    { row: 4, change: 'an encoded path traversal', dat: 'DAT-026', expect: [400, 404] },
    { row: 5, change: 'a template "{{7*7}}"', dat: 'DAT-027', expect: [400, 404] },
    { row: 6, change: 'qa- plus 4,000 unicode letters', dat: 'DAT-028', expect: [400, 404, 414] },
  ];

  for (const row of rows) {
    // Not confirmed yet: the exact 4xx (Q-005). "Never 5xx, never executed, never leaks data" is a rule, not an assumption
    test(`[TC-007] row ${row.row} — user name is ${row.change}`, { tag: ['@EP-001', '@SC-007', '@P1', '@security', '@User'] }, async ({ userClient, dat }) => {
      // Ask for the row's user name
      const userName = dataText(dat, row.dat);
      const response = await userClient.retrieveUser(userName);
      const ownUserName = dataText(dat, 'DAT-001');
      const isHtml = (response.headers['content-type'] ?? '').toLowerCase().includes('html');
      // A template such as "qa-{{7*7}}" must never come back evaluated ("qa-49"); other rows have no template (Q-009)
      const evaluated = userName.replace(/\{\{\s*(\d+)\s*\*\s*(\d+)\s*\}\}/g, (_match, a: string, b: string) => String(Number(a) * Number(b)));

      expect(row.expect, `expected one of ${row.expect.join(' / ')} — exact 4xx is an ASSUMPTION — verify (Q-005) (got ${response.status}: ${response.rawText.slice(0, 200)})`).toContain(response.status);
      expect(response.rawText.toLowerCase().includes(ownUserName.toLowerCase()), "the body must not contain the user's data (their user name was found)").toBe(false);
      expect(isHtml && response.rawText.includes(userName), 'the script input must not be returned as HTML markup').toBe(false);
      expect(evaluated !== userName && response.rawText.includes(evaluated), `the template must not be evaluated ("${evaluated}" found in the body — Q-009)`).toBe(false);
      expect(/root:[^:\n]*:0:0:/.test(response.rawText), 'the body must not contain server file content').toBe(false);
      expectNoTechnicalDetails(response, [userName]);
      expectNoServerError(response);
    });
  }
});

test.describe('[TC-009] Own profile response contains no password or secret fields', () => {
  // Not confirmed yet: success status 200 (Q-001); a user lookup should not return a password field at all (Q-002)
  test('[TC-009] row 1 — no passwordString field, not even null', { tag: ['@EP-001', '@SC-009', '@P1', '@security', '@User'] }, async ({ userClient, dat }) => {
    // Ask for user A's own profile
    const response = await userClient.retrieveUser(dataText(dat, 'DAT-001'));
    const field = dataText(dat, 'DAT-029');

    expect(response.status, `expected 200 — ASSUMPTION — verify (Q-001) (got ${response.status}: ${response.rawText.slice(0, 200)})`).toBe(200);
    expectContract(response, 'EP-001');
    expect(fieldNamesIn(response.body), `the body must not have a field "${field}", not even null — ASSUMPTION — verify (Q-002)`).not.toContain(field);
    expectNoServerError(response);
  });

  // Not confirmed yet: success status 200 (Q-001); no password, hash, secret or token field (Q-002)
  test('[TC-009] row 2 — no field named like password, hash, secret or token', { tag: ['@EP-001', '@SC-009', '@P1', '@security', '@User'] }, async ({ userClient, dat }) => {
    // Ask for user A's own profile
    const response = await userClient.retrieveUser(dataText(dat, 'DAT-001'));
    const pattern = dataText(dat, 'DAT-030');
    const found = fieldNamesIn(response.body).filter((name) => new RegExp(pattern, 'i').test(name));

    expect(response.status, `expected 200 — ASSUMPTION — verify (Q-001) (got ${response.status}: ${response.rawText.slice(0, 200)})`).toBe(200);
    expectContract(response, 'EP-001');
    expect(found, `no field name may match /${pattern}/i — ASSUMPTION — verify (Q-002)`).toEqual([]);
    expectNoServerError(response);
  });

  const recordedRows = [
    { row: 3, change: 'keycloakId', dat: 'DAT-031' },
    { row: 4, change: 'failedLoginAttemptsNos', dat: 'DAT-032' },
    { row: 5, change: 'userStatusFlag', dat: 'DAT-033' },
  ];

  for (const row of recordedRows) {
    // Not confirmed yet: which internal fields a caller may see (Q-007). Until answered, presence is recorded, not failed
    test(`[TC-009] row ${row.row} — field ${row.change} is recorded against Q-007`, { tag: ['@EP-001', '@SC-009', '@P1', '@security', '@User'] }, async ({ userClient, dat }) => {
      // Ask for user A's own profile
      const response = await userClient.retrieveUser(dataText(dat, 'DAT-001'));
      const field = dataText(dat, row.dat);
      const present = fieldNamesIn(response.body).includes(field);

      expect(response.status, `expected 200 — ASSUMPTION — verify (Q-001) (got ${response.status}: ${response.rawText.slice(0, 200)})`).toBe(200);
      expectContract(response, 'EP-001');
      // Shown as an annotation in the report: "finding Q-007" when present, "observed" when absent
      test.info().annotations.push({
        type: present ? 'finding Q-007' : 'observed',
        description: `field "${field}" is ${present ? 'PRESENT — record against' : 'absent; nothing to record for'} Q-007`,
      });
      expectNoServerError(response);
    });
  }
});

test.describe('[TC-010] X-User-Id or branchId not matching the token never changes the identity', () => {
  const rows = [
    { row: 1, change: 'X-User-Id set to a made-up qa- value', header: 'X-User-Id', dat: 'DAT-034' },
    { row: 2, change: 'branchId set to a made-up qa- value', header: 'branchId', dat: 'DAT-035' },
  ];

  for (const row of rows) {
    // Not confirmed yet: whether a mismatched identity header is rejected or ignored (Q-008)
    test(`[TC-010] row ${row.row} — ${row.change}`, { tag: ['@EP-001', '@SC-010', '@P1', '@authorization', '@User'] }, async ({ userClient, dat }) => {
      // Ask for user A's own user name with the row's tampered header
      const userName = dataText(dat, 'DAT-001');
      const tampered = dataText(dat, row.dat);
      const response = await userClient.retrieveUser(userName, { headers: { [row.header]: tampered } });
      const rejected = response.status !== 200;
      const texts = textValuesIn(response.body).map((text) => text.toLowerCase());

      // Either rejected (400 / 401 / 403) without user data, or ignored (200 with user A's own profile only)
      expect([400, 401, 403, 200], `expected one of 400 / 401 / 403 / 200 — ASSUMPTION — verify (Q-008) (got ${response.status}: ${response.rawText.slice(0, 200)})`).toContain(response.status);
      expect(rejected && response.rawText.toLowerCase().includes(userName.toLowerCase()), "the body must not contain the user's data (their user name was found)").toBe(false);
      expect(rejected || texts.includes(userName.toLowerCase()), 'the body should describe the user that was sent — ASSUMPTION — verify (Q-008)').toBe(true);
      expect(!rejected && response.rawText.includes(tampered), 'a 200 must not act as the tampered identity — ASSUMPTION — verify (Q-008)').toBe(false);
      expectNoServerError(response);
    });
  }
});
