---
id: TC-005
title: Unknown user name returns not found
endpoints: [EP-001]
scenarios: [SC-005]
tag: User
type: not-found
priority: P2
user: A
expected_status: [404]
db_check: no
data: [DAT-002, DAT-018]
status: approved
---

# TC-005: Unknown user name returns not found

Priority: Medium (P2)  ·  Type: Not-found  ·  Endpoint: EP-001 Retrieve user by user name  ·  Scenario: SC-005

**Precondition**
- You have a token for user A. (How: see "How to get a token" in this folder's README.)
- In Postman, open the base request "Retrieve user by user name (EP-001)" from this folder's README.

**Test data**
- userName (in the path) = `qa-tc005-<6 random letters>` (a made-up name that does not exist; new letters each run)
- All headers unchanged.

**Steps**
1. Replace the user name at the end of the path with the test data value.
2. Click **Send**.
3. Look at the status code and the response body.
4. Cleanup: nothing to clean up (read-only).

**Expected result**
- Status code is **404 Not Found**.
- The body shows no user data (no other user's profile).
- The status code is **never 500** (or any 5xx).

**Note**
- Not confirmed yet — ASSUMPTION — verify (Q-005): the result for an unknown user name is not documented. The API may instead answer 200 with an empty body; if so, record it against Q-005 (do not mark Pass or Fail until it is answered).

**Change log**
- 2026-11-24 · APPROVED WITHOUT REVIEW by the user in the Claude Code session ("approve now, skip review"); /qa:review-tests was not run; contract and coverage matrix still DRAFT (Q-006)
