---
id: TC-009
title: Own profile response contains no password or secret fields
endpoints: [EP-001]
scenarios: [SC-009]
tag: User
type: security
priority: P1
user: A
expected_status: [200]
db_check: no
data: [DAT-001, DAT-002, DAT-029, DAT-030, DAT-031, DAT-032, DAT-033]
status: approved
---

# TC-009: Own profile response contains no password or secret fields

Priority: High (P1)  ·  Type: Security  ·  Endpoint: EP-001 Retrieve user by user name  ·  Scenario: SC-009

**Precondition**
- You have a token for user A. (How: see "How to get a token" in this folder's README.)
- In Postman, open the base request "Retrieve user by user name (EP-001)" from this folder's README.

**Test data**
- Nothing changes. Use the base request as it is (user A's own user name).

**Steps**
1. Click **Send**.
2. Look at the status code.
3. Read every field name in the response body (use Postman's **Pretty** view).
4. Check each row of "Inputs to try" against the body. Mark Pass/Fail per row.
5. Cleanup: nothing to clean up (read-only).

**Expected result**
- Status code is **200 OK**.
- The body has **no** field named `passwordString` — not even with the value `null`.
- The body shows no password, password hash, token or secret value in any field.
- Internal account fields (`keycloakId`, `failedLoginAttemptsNos`, `userStatusFlag`) are present only if Q-007 approves them.
- The status code is **never 500** (or any 5xx).

**Note**
- Not confirmed yet — ASSUMPTION — verify (Q-001): success status 200.
- Not confirmed yet — ASSUMPTION — verify (Q-002): a user lookup should not return a `passwordString` field at all.
- Not confirmed yet — ASSUMPTION — verify (Q-007): which internal account fields a caller may see. Until answered, a row 3-5 finding is recorded against Q-007, not as Fail.

**Inputs to try**

| # | Check in the response body | Expected | Pass/Fail |
|---|---|---|---|
| 1 | Field `passwordString` | Not present (not even `null`) | |
| 2 | Any field whose name contains `password`, `hash`, `secret` or `token` | Not present | |
| 3 | Field `keycloakId` | Present only if Q-007 allows it | |
| 4 | Field `failedLoginAttemptsNos` | Present only if Q-007 allows it | |
| 5 | Field `userStatusFlag` | Present only if Q-007 allows it | |

**Change log**
- 2026-11-24 · APPROVED WITHOUT REVIEW by the user in the Claude Code session ("approve now, skip review"); /qa:review-tests was not run; contract and coverage matrix still DRAFT (Q-006)
