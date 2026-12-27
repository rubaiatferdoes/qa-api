---
id: TC-003
title: Request with one required header missing is rejected
endpoints: [EP-001]
scenarios: [SC-003]
tag: User
type: negative
priority: P2
user: A
expected_status: [400]
db_check: no
data: [DAT-001, DAT-002, DAT-010, DAT-011, DAT-012, DAT-013, DAT-014]
status: approved
---

# TC-003: Request with one required header missing is rejected

Priority: Medium (P2)  ·  Type: Negative  ·  Endpoint: EP-001 Retrieve user by user name  ·  Scenario: SC-003

**Precondition**
- You have a token for user A. (How: see "How to get a token" in this folder's README.)
- In Postman, open the base request "Retrieve user by user name (EP-001)" from this folder's README.

**Test data**
- userName (in the path) = `<value of QA_TENANT_A_USER>` (unchanged)
- One header removed per row of "Inputs to try"; the other four stay as in the base request.

**Steps**
1. Untick (disable) the header named in the row. Keep the other four headers ticked.
2. Click **Send**.
3. Look at the status code and the response body.
4. Tick the header again.
5. Repeat steps 1-4 for every row below. Mark Pass/Fail per row.
6. Cleanup: nothing to clean up (read-only).

**Expected result**
- Status code is **400 Bad Request** for every row.
- The body shows no user data and no stack trace.
- The status code is **never 500** (or any 5xx).

**Note**
- Not confirmed yet — ASSUMPTION — verify (Q-003): the contract marks all five headers as required but does not say what happens when one is missing. If the API answers 200, record it against Q-003 (do not mark the row Pass).

**Inputs to try**

| # | Header removed | Expected status | Pass/Fail |
|---|---|---|---|
| 1 | `X-App-Id` | 400 Bad Request | |
| 2 | `X-Function-Id` | 400 Bad Request | |
| 3 | `X-Function-Name` | 400 Bad Request | |
| 4 | `X-User-Id` | 400 Bad Request | |
| 5 | `branchId` | 400 Bad Request | |

**Change log**
- 2026-11-24 · APPROVED WITHOUT REVIEW by the user in the Claude Code session ("approve now, skip review"); /qa:review-tests was not run; contract and coverage matrix still DRAFT (Q-006)
