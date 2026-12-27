---
id: TC-011
title: User without the right to this function is refused
endpoints: [EP-001]
scenarios: [SC-011]
tag: User
type: authorization
priority: P1
user: B
expected_status: [403]
db_check: no
data: []
status: draft
---

# TC-011: User without the right to this function is refused

Priority: High (P1)  ·  Type: Authorization  ·  Endpoint: EP-001 Retrieve user by user name  ·  Scenario: SC-011

> **BLOCKED — do not run yet.** Needs a second QA user (user B, `QA_TENANT_B_USER` / `QA_TENANT_B_PASSWORD` in `.env`) whose role does **not** have the right to function `101001` ("User Profile Registration"). Only user A exists today. Until then, mark this case "Blocked", not Pass or Fail.

**Precondition**
- User B is set up in `.env` and the test environment owner confirms B's role lacks the right to function `101001`.
- You have a token for user B. (How: see "How to get a token" in this folder's README; get it while logged in as user B.)
- In Postman, open the base request "Retrieve user by user name (EP-001)" from this folder's README.

**Test data**
- Bearer Token = user B's token
- userName (in the path) = `<value of QA_TENANT_B_USER>` (B's own user name — so no one else's record is read)
- `X-User-Id` = `<value of QA_TENANT_B_USER>`
- Other headers unchanged (`X-Function-Id` = `101001`).

**Steps**
1. Paste user B's token in the **Authorization** tab.
2. Set the path user name and `X-User-Id` to user B's user name.
3. Click **Send**.
4. Look at the status code and the response body.
5. Cleanup: nothing to clean up (read-only).

**Expected result**
- Status code is **403 Forbidden**.
- The body shows no user data.
- The status code is **never 500** (or any 5xx).

**Note**
- Not confirmed yet — ASSUMPTION — verify (Q-005): the status for a user without access is not documented.
