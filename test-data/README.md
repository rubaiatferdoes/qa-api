# Test data

> Status: DRAFT — written by `/qa:test-data` on 2026-11-24 from TC-001..TC-007, TC-009, TC-010. Those cases were approved by the user **without review** (`/qa:review-tests` was not run). The contract is a DRAFT built from Postman and is **not human-approved** (Q-006).

Files: `valid-data.json` (2), `negative-data.json` (13), `security-data.json` (20). Read them with the `dat` fixture (`automation/framework/data/testData.ts`).

## How to read a record

| Value | Meaning | Filled by |
|---|---|---|
| `null` (on a header) | Leave the header out completely | the spec |
| `{qa-name}` | A unique made-up name, e.g. `qa-tc005-lz3k9a-w0-x7f1`. It never matches a real user | `testData.ts` |
| `{repeat:ü:4000}` | `ü` × 4000 | `testData.ts` |
| `{env:NAME}` | The value of `NAME` from `.env`. `{env:QA_API_EXTRA_HEADERS:X-App-Id}` = the `X-App-Id` entry inside that variable | **the spec** (see F-1) |
| `{runtime:token-of-user-A}` | User A's real token, fetched at run time. Never stored | **the spec** (see F-1) |
| `{"prefix": …, "body": …}` | Send `prefix + body` (DAT-028) | the spec |
| `{"source": …, "transform": …}` | Take the source, apply the change (DAT-008) | the spec |

- Path values (`path.userName`) are stored **decoded**. Encode them once with `encodeURIComponent` before you put them in the URL. Example: DAT-021 `qa-tc006/x` is sent as `qa-tc006%2Fx`. Never encode twice.
- Header values are sent as stored.
- No record holds a real user name, token, password or URL.

## Records by case

| Case | Base | Records under test | Kind |
|---|---|---|---|
| TC-001 | DAT-001, DAT-002 | (base request only) | valid |
| TC-002 | DAT-001, DAT-002 | DAT-003..DAT-009: no, empty, malformed or invalid token, and a token in the wrong place | security |
| TC-003 | DAT-001, DAT-002 | DAT-010..DAT-014: one required header left out | negative |
| TC-004 | DAT-001, DAT-002 | DAT-015..DAT-017: wrong header value | negative |
| TC-005 | DAT-002 | DAT-018: unknown `qa-` user name | negative |
| TC-006 | DAT-002 | DAT-019..DAT-022: invalid user name shapes | negative |
| TC-007 | DAT-002 | DAT-023..DAT-028: injection and oversized user name | security |
| TC-009 | DAT-001, DAT-002 | DAT-029..DAT-033: forbidden or questioned response fields | security |
| TC-010 | DAT-001, DAT-002 | DAT-034, DAT-035: tampered `X-User-Id` / `branchId` | security |

TC-008 and TC-011 are draft and blocked, so they have no data yet.

## Assumptions (no limit invented)

| Records | Not documented | Question |
|---|---|---|
| DAT-001, DAT-002 | Success status and response body | Q-001 |
| DAT-029, DAT-030 | Whether a password field may be returned at all | Q-002 |
| DAT-010..DAT-017 | Whether the custom headers are checked, and which status is returned | Q-003 |
| DAT-001, DAT-018, DAT-034 | Which user names may be used | Q-004 |
| DAT-018..DAT-028 | Status for an unknown or invalid user name. No pattern or maxLength exists for `userName`. The 4000 in DAT-028 is the case's chosen oversized value, not a limit | Q-005 |
| all | The contract itself is a draft | Q-006 |
| DAT-031..DAT-033 | Which internal account fields a caller may see | Q-007 |
| DAT-034, DAT-035 | Whether mismatched identity headers are rejected or ignored | Q-008 |

## Findings for `/qa:automate`

- **F-1:** `testData.ts` does not fill `{env:…}` or `{runtime:…}`. They pass through unchanged. The spec must resolve them. If it forgets, the literal text is sent and the test checks the wrong thing.
- **F-2 (DAT-020):** a user name of `.` is a dot path segment. URL normalisation (WHATWG `URL`, Postman) can drop it, so the request ends up going to `/User/RetrieveByUserName/`. Check the path that is actually sent. If `.` was removed, report the row as not executed. Do not change the value.
- **F-3 (DAT-018, DAT-034, DAT-035):** `{qa-name}` gives `qa-tc005-<time>-w<n>-<4 random>`, not the case's `qa-tc005-<6 random letters>`. It serves the same purpose (unique, never real).
- **F-4 (DAT-002):** the snapshot says `X-User-Id` and `branchId` are "sent from `QA_API_EXTRA_HEADERS`". The approved README uses `QA_TENANT_A_USER` and `1`. DAT-002 follows the approved case. Confirm that both sources give user A's identity (related to Q-008).
- **F-5 (DAT-007):** Node's HTTP client may refuse `✓` in a header before sending. If it does, record that. Do not drop the row.
