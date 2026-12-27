---
id: TC-006
title: Invalid user name shapes are rejected
endpoints: [EP-001]
scenarios: [SC-006]
tag: User
type: negative
priority: P2
user: A
expected_status: [400, 404]
db_check: no
data: [DAT-002, DAT-019, DAT-020, DAT-021, DAT-022]
status: approved
---

# TC-006: Invalid user name shapes are rejected

Priority: Medium (P2)  ·  Type: Negative  ·  Endpoint: EP-001 Retrieve user by user name  ·  Scenario: SC-006

**Precondition**
- You have a token for user A. (How: see "How to get a token" in this folder's README.)
- In Postman, open the base request "Retrieve user by user name (EP-001)" from this folder's README.

**Test data**
- userName (in the path) = the value of each row of "Inputs to try". Type it exactly as shown (already URL-encoded where needed).
- All headers unchanged.

**Steps**
1. Replace the user name at the end of the path with the value in the row.
2. Click **Send**.
3. Look at the status code and the response body.
4. Repeat steps 1-3 for every row below. Mark Pass/Fail per row.
5. Cleanup: nothing to clean up (read-only).

**Expected result**
- Status code is **400 Bad Request** or **404 Not Found** for every row.
- The body shows no user data and no stack trace.
- The status code is **never 500** (or any 5xx).

**Note**
- Not confirmed yet — ASSUMPTION — verify (Q-005): no format or pattern for userName is documented, so whether 400 or 404 is right is not known.

**Inputs to try**

| # | userName in the path | Expected status | Pass/Fail |
|---|---|---|---|
| 1 | `%20` (a single space, encoded) | 400 Bad Request or 404 Not Found | |
| 2 | `.` (a single dot) | 400 Bad Request or 404 Not Found | |
| 3 | `qa-tc006%2Fx` (contains an encoded slash) | 400 Bad Request or 404 Not Found | |
| 4 | `qa-tc006-ünïcødé-测试` (non-ASCII letters) | 400 Bad Request or 404 Not Found | |

**Change log**
- 2026-11-24 · APPROVED WITHOUT REVIEW by the user in the Claude Code session ("approve now, skip review"); /qa:review-tests was not run; contract and coverage matrix still DRAFT (Q-006)
