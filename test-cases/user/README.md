# Test Cases — User

> Based on `docs/coverage/coverage-matrix.md` (**DRAFT** — this set was generated with `allow-draft` and is **not human-approved**) · test environment only · dummy data only

The contract for this service is a DRAFT built from Postman (Q-006). Only the **401** is documented. Every other expected result is marked `Not confirmed yet — ASSUMPTION — verify (Q-nnn)`. What the API returned in earlier calls is an observation, not an expected result.

## How to get a token
1. Open a terminal in the project folder.
2. Run `python scripts/get_api_token.py --raw`. It prints the token (never paste it into a file or a chat).
3. In Postman, open the request's **Authorization** tab, choose **Bearer Token**, and paste the token.
   The token expires; if you get **401 Unauthorized**, repeat steps 2–3.

The token belongs to user A (`QA_TENANT_A_USER` in `.env`). No user B is configured yet, so cases that need a second user are **BLOCKED** (see the table below).

## Base request: Retrieve user by user name (EP-001)
Every case for this endpoint starts from this request and changes only the values in its Test data.
- Method and URL: `GET <Sentinel base URL>/User/RetrieveByUserName/{userName}`  (`<Sentinel base URL>` = `TEST_ENV_API_URL_SENTINEL` in `.env`)
- Path value: `{userName}` = `<value of QA_TENANT_A_USER>` (user A's own user name — the only real user name tests may use until Q-004 is answered)
- Authorization: **Bearer Token** = the token from "How to get a token"
- Headers (all five are required):

| Header | Value | Note |
|---|---|---|
| `X-App-Id` | `1` | This service's own value. It differs from the value in `QA_API_EXTRA_HEADERS` — use `1` here (Q-003) |
| `X-Function-Id` | `101001` | |
| `X-Function-Name` | `User Profile Registration` | |
| `X-User-Id` | `<value of QA_TENANT_A_USER>` | |
| `branchId` | `1` | |

- Body: none (GET).
- Cleanup: nothing to clean up (read-only). This request never creates or changes data.

**Rule for every case:** request only user A's own user name or a generated name starting with `qa-`. Never type another person's user name or id (Q-004).

## Test cases
| TC | Title | Endpoints | Type | Priority | User | Status | Blocked? |
|---|---|---|---|---|---|---|---|
| [TC-001](TC-001-get-own-user-profile.md) | Get user A's own profile with a valid token and all headers | EP-001 | positive | P0 | A | approved (no review) | no |
| [TC-002](TC-002-missing-or-invalid-token-rejected.md) | Missing, empty, malformed or invalid token is rejected with 401 | EP-001 | authentication | P1 | none | approved (no review) | no |
| [TC-003](TC-003-required-header-missing.md) | Request with one required header missing is rejected | EP-001 | negative | P2 | A | approved (no review) | no |
| [TC-004](TC-004-required-header-wrong-value.md) | Request with a wrong value in a required header is rejected | EP-001 | negative | P2 | A | approved (no review) | no |
| [TC-005](TC-005-unknown-user-name-not-found.md) | Unknown user name returns not found | EP-001 | not-found | P2 | A | approved (no review) | no |
| [TC-006](TC-006-invalid-user-name-shape.md) | Invalid user name shapes are rejected | EP-001 | negative | P2 | A | approved (no review) | no |
| [TC-007](TC-007-injection-and-oversized-user-name.md) | Injection and oversized user name never cause a server error | EP-001 | security | P1 | A | approved (no review) | no |
| [TC-008](TC-008-other-user-profile-access.md) | User A cannot read another user's profile | EP-001 | authorization | P1 | A | draft | **yes** (Q-004, no user B) |
| [TC-009](TC-009-profile-response-hides-secrets.md) | Own profile response contains no password or secret fields | EP-001 | security | P1 | A | approved (no review) | no |
| [TC-010](TC-010-header-identity-tampering.md) | X-User-Id or branchId not matching the token never changes the identity | EP-001 | authorization | P1 | A | approved (no review) | no |
| [TC-011](TC-011-user-without-function-right.md) | User without the right to this function is refused | EP-001 | authorization | P1 | B | draft | **yes** (no second user/role) |

## Coverage
| EP | Method | Path | Scenarios | Test cases | Covered? |
|---|---|---|---|---|---|
| EP-001 | GET | `/User/RetrieveByUserName/{userName}` | SC-001..SC-011 | TC-001..TC-011 | ✅ (TC-008, TC-011 blocked) |

## Open assumptions
| Case | Assumption | Question |
|---|---|---|
| TC-001, TC-009 | Success is **200 OK** with user A's profile as JSON; no response schema | Q-001 |
| TC-003, TC-004 | Missing or wrong custom headers give **400** (or **403**) | Q-003 |
| TC-005, TC-006, TC-007 | Unknown or invalid user name gives **404** or **400** | Q-005 |
| TC-008 | Another user's name gives **403** or **404**; which names may be used | Q-004, Q-005 |
| TC-009 | No `passwordString` field; internal account fields not exposed | Q-002, Q-007 |
| TC-010 | Mismatched `X-User-Id` / `branchId` is rejected or ignored | Q-008 |
| TC-011 | A user without the function right gets **403** | Q-005 |
| all | The draft contract itself | Q-006 |
