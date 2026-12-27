> Status: DRAFT

# Coverage matrix

Generated 2026-11-24 by `/qa:coverage allow-draft`. **Not human-approved:** the input inventory and the contract (`docs/inputs/openapi.from-postman.json`, built from Postman) are DRAFT (Q-006). Machine copy: `coverage-matrix.json`.

Subset: all active endpoints → EP-001. No `critical_tags` in `config/scope.json` → no priority raise. `DB_ACCESS=none`; read-only GET, no test data created.

## Per endpoint

| EP | Method | Path | Scenarios by category | Gaps |
|---|---|---|---|---|
| EP-001 | GET | `/User/RetrieveByUserName/{userName}` | positive 1 · authentication 1 · negative-validation 3 · not-found 1 · security 2 · authorization 3 (11) | no response schema (Q-001); only 401 documented (Q-005); header checks unknown (Q-003); SC-008, SC-011 blocked; contract is DRAFT (Q-006) |

## Scenarios

| SC | EP | Category | Scenario | Technique | Expected | Source | Priority | Status |
|---|---|---|---|---|---|---|---|---|
| SC-001 | EP-001 | positive | Get the QA user's own profile: user A's own user name, valid token, all five required headers (X-App-Id = this service's value) | equivalence partitioning (valid class) | ASSUMPTION — verify (Q-001): 200, JSON body for the requested user name; not 5xx. Schema check not possible: no response schema documented (Q-001) | openapi: GET /User/RetrieveByUserName/{userName} responses.200 (marked ASSUMPTION in the draft) — Q-001, Q-006 | P0 | active |
| SC-002 | EP-001 | authentication | Missing, empty, malformed, invalid-signature token, and token in the query string instead of the header (data-driven) | equivalence partitioning (one invalid class per row) | 401, no user data in the body, no stack trace; not 5xx | openapi: GET /User/RetrieveByUserName/{userName} responses.401; security bearerAuth; auth-security §1, §3 API2/API8 | P1 | active |
| SC-003 | EP-001 | negative-validation | One required header missing at a time: X-App-Id, X-Function-Id, X-Function-Name, X-User-Id, branchId (data-driven) | equivalence partitioning (missing required) | ASSUMPTION — verify (Q-003): 400; not 5xx, no user data | openapi: GET /User/RetrieveByUserName/{userName} parameters[in=header].required=true (outcome undocumented) — Q-003 | P2 | active |
| SC-004 | EP-001 | negative-validation | Required header present with a wrong value: X-App-Id = the main API's value instead of this service's; unknown X-Function-Id / X-Function-Name (data-driven) | equivalence partitioning (invalid value) | ASSUMPTION — verify (Q-003): 400 or 403 (or ignored if headers are not checked); not 5xx | openapi: GET /User/RetrieveByUserName/{userName} parameters X-App-Id, X-Function-Id, X-Function-Name (outcome undocumented) — Q-003 | P2 | active |
| SC-005 | EP-001 | not-found | User name that does not exist: a generated qa- name, e.g. qa-sc005-<random> | equivalence partitioning (unknown id) | ASSUMPTION — verify (Q-005): 404 (or 200 with empty body); not 5xx, no other user's data | none — Q-005 | P2 | active |
| SC-006 | EP-001 | negative-validation | Invalid user name shape: whitespace only (%20), a single dot, encoded slash (%2F), non-ASCII (data-driven) | equivalence partitioning (bad format) | ASSUMPTION — verify (Q-005): 400 or 404; not 5xx, no user data | none — Q-005 (no pattern/format documented) | P2 | active |
| SC-007 | EP-001 | security | Injection and oversized input in userName: SQL (' OR '1'='1 and '; DROP TABLE x; --), script tag, encoded path traversal, template {{7*7}}, very long unicode (over 4,000 chars) | attack inputs (auth-security §4), OWASP API4/API8 | 4xx or not-found; never 5xx; input never executed or reflected as markup; error body without stack trace, SQL or file paths; never returns a real user's record | auth-security §3 API4/API8, §4; CLAUDE.md §3 (exact 4xx — Q-005) | P1 | active |
| SC-008 | EP-001 | authorization | Object-level access (OWASP API1): user A requests a different, existing user name | BOLA probe | ASSUMPTION — verify (Q-005): 403 or 404, no other user's data. A 200 with another user's profile is a finding | none — Q-004, Q-005; auth-security §2 | P1 | active — **BLOCKED:** Q-004 (no approved second user name; tests must not read other people's records) and no user B configured |
| SC-009 | EP-001 | security | Excessive data exposure (OWASP API3): user A's own profile response contains no password or secret field (passwordString) and only fields the caller may see | response property review | ASSUMPTION — verify (Q-002, Q-007): no passwordString field (not even null); internal account/security fields only if approved | auth-security §3 API3 — Q-002, Q-007 | P1 | active |
| SC-010 | EP-001 | authorization | Header identity tampering: user A's token with X-User-Id (then branchId) set to a value that is not A's — a qa- placeholder, never a real person's id | equivalence partitioning (identity mismatch) | ASSUMPTION — verify (Q-008): rejected (400/401/403) or ignored (token identity wins); never answers as another identity; not 5xx | none — Q-008; auth-security §2 (request sets an id it should not) | P1 | active |
| SC-011 | EP-001 | authorization | Function-level access (OWASP API5): a valid token of a user without the right to this function (X-Function-Id) calls EP-001 | role/permission probe | ASSUMPTION — verify (Q-005): 403; not 5xx, no user data | none — Q-005; auth-security §2, §3 API5 | P1 | active — **BLOCKED:** no second user/role without this right is configured (only user A exists) |

Every negative and security scenario also asserts "not 5xx" (CLAUDE.md §3). The 200 body and the 401 seen in earlier calls are **observations**, not expected results (CLAUDE.md §2).

## Parked

| EP | Category | Item | Reason |
|---|---|---|---|
| EP-001 | boundary | userName min/max length | no minLength/maxLength documented; oversized input covered by SC-007. Re-open when Q-001/Q-006 give limits |
| EP-001 | authentication | Expired token | no documented way to obtain an expired token (auth-security §1) |
| EP-001 | negative-validation | Own user name in other case / with leading or trailing spaces | matching rules undocumented; P3 edge case — re-open after Q-005 |
| EP-001 | security | Other HTTP methods (POST/PUT/DELETE) on the path | not documented; a write method against a real user's path is a destructive risk needing approval (CLAUDE.md §1) |
| EP-001 | content-type | Wrong Content-Type / malformed JSON | not applicable — no request body |
| EP-001 | persistence | Write then read back | not applicable — read-only GET; no data is created |

## Open questions (`docs/questions.md`)

| Q | Used by | Topic |
|---|---|---|
| Q-001 | SC-001 | Success status and response schema |
| Q-002 | SC-009 | Should the response contain `passwordString` |
| Q-003 | SC-003, SC-004 | Are the custom headers checked; outcome when missing or wrong |
| Q-004 | SC-001, SC-008 | Which user names tests may use |
| Q-005 | SC-005, SC-006, SC-007, SC-008, SC-011 | Negative responses (unknown/invalid name, no access) |
| Q-006 | all | No real Swagger; who approves the draft contract |
| Q-007 (new) | SC-009 | May the response expose internal account fields (`keycloakId`, `failedLoginAttemptsNos`, `userStatusFlag`)? |
| Q-008 (new) | SC-010 | `X-User-Id` / `branchId` not matching the token's user: rejected, or which identity wins? |

## Self-check

- [x] every active endpoint in scope has a `positive` scenario (SC-001)
- [x] every `auth_required` endpoint has an `authentication` scenario (SC-002)
- [x] every write operation has a `persistence` scenario — n/a, no write operations
- [x] every documented constraint is covered or parked (required userName → SC-006; 5 required headers → SC-003, SC-004; no length/pattern documented → parked)
- [x] no scenario expects a 5xx
- [x] negative/boundary/not-found scenarios ≤ 6 (SC-003, SC-004, SC-005, SC-006 = 4)
