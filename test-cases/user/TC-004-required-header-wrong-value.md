---
id: TC-004
title: Request with a wrong value in a required header is rejected
endpoints: [EP-001]
scenarios: [SC-004]
tag: User
type: negative
priority: P2
user: A
expected_status: [400, 403]
db_check: no
data: [DAT-001, DAT-002, DAT-015, DAT-016, DAT-017]
status: approved
---

# TC-004: Request with a wrong value in a required header is rejected

Priority: Medium (P2)  ·  Type: Negative  ·  Endpoint: EP-001 Retrieve user by user name  ·  Scenario: SC-004

**Precondition**
- You have a token for user A. (How: see "How to get a token" in this folder's README.)
- In Postman, open the base request "Retrieve user by user name (EP-001)" from this folder's README.

**Test data**
- userName (in the path) = `<value of QA_TENANT_A_USER>` (unchanged)
- One header value changed per row of "Inputs to try"; the other headers stay as in the base request.

**Steps**
1. Change the header named in the row to the value in the row.
2. Click **Send**.
3. Look at the status code and the response body.
4. Put the header back to its base value.
5. Repeat steps 1-4 for every row below. Mark Pass/Fail per row.
6. Cleanup: nothing to clean up (read-only).

**Expected result**
- Status code is **400 Bad Request** or **403 Forbidden** for every row.
- The body shows no user data and no stack trace.
- The status code is **never 500** (or any 5xx).

**Note**
- Not confirmed yet — ASSUMPTION — verify (Q-003): it is not documented whether this service checks `X-App-Id`, `X-Function-Id` and `X-Function-Name`, nor which status a wrong value gives. If the API answers 200 (header ignored), record it against Q-003 (do not mark the row Pass).

**Inputs to try**

| # | Header = wrong value | Expected status | Pass/Fail |
|---|---|---|---|
| 1 | `X-App-Id` = the `X-App-Id` value from `QA_API_EXTRA_HEADERS` in `.env` (the main API's value, not this service's `1`) | 400 Bad Request or 403 Forbidden | |
| 2 | `X-Function-Id` = `999999` (unknown function id) | 400 Bad Request or 403 Forbidden | |
| 3 | `X-Function-Name` = `qa-unknown-function` (unknown function name) | 400 Bad Request or 403 Forbidden | |

**Change log**
- 2026-11-24 · APPROVED WITHOUT REVIEW by the user in the Claude Code session ("approve now, skip review"); /qa:review-tests was not run; contract and coverage matrix still DRAFT (Q-006)
