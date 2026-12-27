---
id: TC-001
title: Get user A's own profile with a valid token and all headers
endpoints: [EP-001]
scenarios: [SC-001]
tag: User
type: positive
priority: P0
user: A
expected_status: [200]
db_check: no
data: [DAT-001, DAT-002]
status: approved
---

# TC-001: Get user A's own profile with a valid token and all headers

Priority: High (P0)  ·  Type: Positive  ·  Endpoint: EP-001 Retrieve user by user name  ·  Scenario: SC-001

**Precondition**
- You have a token for user A. (How: see "How to get a token" in this folder's README.)
- In Postman, open the base request "Retrieve user by user name (EP-001)" from this folder's README.

**Test data**
- Nothing changes. Use the base request as it is:
  - userName (in the path) = `<value of QA_TENANT_A_USER>` (user A's own user name)
  - all five headers as listed in the README (`X-App-Id` = `1`)

**Steps**
1. Check that the path ends with user A's own user name and all five headers are filled in.
2. Click **Send**.
3. Look at the status code and the response body.
4. Cleanup: nothing to clean up (read-only).

**Expected result**
- Status code is **200 OK**.
- The response body is JSON and describes the user whose user name you sent (user A).
- The body does not contain any other user's data.
- The status code is **never 500** (or any 5xx).

**Note**
- Not confirmed yet — ASSUMPTION — verify (Q-001): the success status (200) and the response fields are not documented; there is no response schema to check against.
- Not confirmed yet — ASSUMPTION — verify (Q-004): user A's own user name is the only real user name this case may use.

**Change log**
- 2026-11-24 · APPROVED WITHOUT REVIEW by the user in the Claude Code session ("approve now, skip review"); /qa:review-tests was not run; contract and coverage matrix still DRAFT (Q-006)
