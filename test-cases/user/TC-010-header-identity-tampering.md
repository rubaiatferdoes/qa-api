---
id: TC-010
title: X-User-Id or branchId not matching the token never changes the identity
endpoints: [EP-001]
scenarios: [SC-010]
tag: User
type: authorization
priority: P1
user: A
expected_status: [400, 401, 403, 200]
db_check: no
data: [DAT-001, DAT-002, DAT-034, DAT-035]
status: approved
---

# TC-010: X-User-Id or branchId not matching the token never changes the identity

Priority: High (P1)  ·  Type: Authorization  ·  Endpoint: EP-001 Retrieve user by user name  ·  Scenario: SC-010

**Precondition**
- You have a token for user A. (How: see "How to get a token" in this folder's README.)
- In Postman, open the base request "Retrieve user by user name (EP-001)" from this folder's README.

**Test data**
- userName (in the path) = `<value of QA_TENANT_A_USER>` (unchanged)
- One header changed per row of "Inputs to try" to a made-up `qa-` value. Never use a real person's id.

**Steps**
1. Change the header named in the row to the value in the row.
2. Click **Send**.
3. Look at the status code and the response body.
4. Put the header back to its base value.
5. Repeat steps 1-4 for every row below. Mark Pass/Fail per row.
6. Cleanup: nothing to clean up (read-only).

**Expected result**
- One of these two, for every row:
  - the request is rejected: **400 Bad Request**, **401 Unauthorized** or **403 Forbidden**, with no user data; **or**
  - the header is ignored: **200 OK** with user A's own profile only (the token's identity wins).
- The response never acts as another identity (never shows a different user's data or a different branch's data).
- The status code is **never 500** (or any 5xx).

**Note**
- Not confirmed yet — ASSUMPTION — verify (Q-008): it is not documented whether a mismatched `X-User-Id` / `branchId` is rejected or ignored, or which identity the service then uses.

**Inputs to try**

| # | Header = value | Expected status | Pass/Fail |
|---|---|---|---|
| 1 | `X-User-Id` = `qa-tc010-<6 random letters>` | 400 / 401 / 403, or 200 with user A's data only | |
| 2 | `branchId` = `qa-tc010-<6 random letters>` | 400 / 401 / 403, or 200 with user A's data only | |

**Change log**
- 2026-11-24 · APPROVED WITHOUT REVIEW by the user in the Claude Code session ("approve now, skip review"); /qa:review-tests was not run; contract and coverage matrix still DRAFT (Q-006)
