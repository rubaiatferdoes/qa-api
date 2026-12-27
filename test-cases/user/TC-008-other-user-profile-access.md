---
id: TC-008
title: User A cannot read another user's profile
endpoints: [EP-001]
scenarios: [SC-008]
tag: User
type: authorization
priority: P1
user: A
expected_status: [403, 404]
db_check: no
data: []
status: draft
---

# TC-008: User A cannot read another user's profile

Priority: High (P1)  ·  Type: Authorization  ·  Endpoint: EP-001 Retrieve user by user name  ·  Scenario: SC-008

> **BLOCKED — do not run yet.** Needs an approved second user name (Q-004) and user B configured in `.env` (`QA_TENANT_B_USER`). Tests must never read other people's records. Until then, mark this case "Blocked", not Pass or Fail.

**Precondition**
- Q-004 is answered and user B is set up: `QA_TENANT_B_USER` in `.env` holds a QA user name approved for testing.
- You have a token for user A. (How: see "How to get a token" in this folder's README.)
- In Postman, open the base request "Retrieve user by user name (EP-001)" from this folder's README.

**Test data**
- userName (in the path) = `<value of QA_TENANT_B_USER>` (user B's user name — an existing user who is not A)
- Token and all headers stay user A's (unchanged).

**Steps**
1. Replace the user name at the end of the path with user B's user name.
2. Keep user A's token and headers.
3. Click **Send**.
4. Look at the status code and the response body.
5. Cleanup: nothing to clean up (read-only).

**Expected result**
- Status code is **403 Forbidden** or **404 Not Found**.
- The body contains none of user B's data.
- The status code is **never 500** (or any 5xx).
- A **200 OK** with user B's profile is a security finding (OWASP API1) — mark Fail and report it.

**Note**
- Not confirmed yet — ASSUMPTION — verify (Q-005): whether 403 or 404 is returned for another user's name is not documented.
- Not confirmed yet — ASSUMPTION — verify (Q-004): which second user name tests may use.
