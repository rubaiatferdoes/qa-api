---
id: TC-002
title: Missing, empty, malformed or invalid token is rejected with 401
endpoints: [EP-001]
scenarios: [SC-002]
tag: User
type: authentication
priority: P1
user: none
expected_status: [401]
db_check: no
data: [DAT-001, DAT-002, DAT-003, DAT-004, DAT-005, DAT-006, DAT-007, DAT-008, DAT-009]
status: approved
---

# TC-002: Missing, empty, malformed or invalid token is rejected with 401

Priority: High (P1)  ·  Type: Authentication  ·  Endpoint: EP-001 Retrieve user by user name  ·  Scenario: SC-002

**Precondition**
- No valid token is sent. Each row below uses a missing or wrong token. (Rows 6 and 7 start from a real token of user A — see "How to get a token" in this folder's README.)
- In Postman, open the base request "Retrieve user by user name (EP-001)" from this folder's README.

**Test data**
- userName (in the path) = `<value of QA_TENANT_A_USER>` (unchanged)
- All five headers unchanged.
- Authorization: changed per row of "Inputs to try".

**Steps**
1. Set the Authorization as shown in the row (for row 1 choose **No Auth**).
2. Click **Send**.
3. Look at the status code and the response body.
4. Repeat steps 1-3 for every row below. Mark Pass/Fail per row.
5. Cleanup: nothing to clean up (read-only).

**Expected result**
- Status code is **401 Unauthorized** for every row.
- The body shows no user data (no user name, id or profile fields of user A).
- The body shows no stack trace, SQL text or file paths.
- The status code is **never 500** (or any 5xx).

**Note**
- none (401 for a missing or invalid Bearer token is documented; the contract itself is still a draft — Q-006).

**Inputs to try**

| # | Authorization | Expected status | Pass/Fail |
|---|---|---|---|
| 1 | No Authorization header at all (Postman: **No Auth**) | 401 Unauthorized | |
| 2 | Empty token: header `Authorization` = `Bearer ` (nothing after the space) | 401 Unauthorized | |
| 3 | Malformed: Bearer Token = `abc` | 401 Unauthorized | |
| 4 | Malformed: Bearer Token = `qa.twoparts` (two parts instead of three) | 401 Unauthorized | |
| 5 | Malformed: Bearer Token = `qa token with spaces ✓` (spaces and unicode) | 401 Unauthorized | |
| 6 | Invalid signature: a real token with its last 5 characters changed | 401 Unauthorized | |
| 7 | Wrong place: **No Auth**, and the real token added to the URL as `?access_token=<token>` | 401 Unauthorized | |

**Change log**
- 2026-11-24 · APPROVED WITHOUT REVIEW by the user in the Claude Code session ("approve now, skip review"); /qa:review-tests was not run; contract and coverage matrix still DRAFT (Q-006)
