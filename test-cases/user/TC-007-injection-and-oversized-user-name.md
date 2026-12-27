---
id: TC-007
title: Injection and oversized user name never cause a server error
endpoints: [EP-001]
scenarios: [SC-007]
tag: User
type: security
priority: P1
user: A
expected_status: [400, 404, 414]
db_check: no
data: [DAT-002, DAT-023, DAT-024, DAT-025, DAT-026, DAT-027, DAT-028]
status: approved
---

# TC-007: Injection and oversized user name never cause a server error

Priority: High (P1)  ·  Type: Security  ·  Endpoint: EP-001 Retrieve user by user name  ·  Scenario: SC-007

**Precondition**
- You have a token for user A. (How: see "How to get a token" in this folder's README.)
- In Postman, open the base request "Retrieve user by user name (EP-001)" from this folder's README.
- For row 6, add this line in the request's **Pre-request Script** tab: `pm.variables.set('longName', 'qa-' + 'ü'.repeat(4000));`

**Test data**
- userName (in the path) = the value of each row of "Inputs to try". Let Postman URL-encode it (or encode it yourself).
- All headers unchanged.

**Steps**
1. Replace the user name at the end of the path with the value in the row.
2. Click **Send**.
3. Look at the status code and the response body.
4. Repeat steps 1-3 for every row below. Mark Pass/Fail per row.
5. Cleanup: remove the Pre-request Script line again. Nothing else to clean up (read-only).

**Expected result**
- Status code is a **4xx** client error for every row — most likely **400 Bad Request** or **404 Not Found** (**414 URI Too Long** is also fine for row 6).
- The body never returns a real user's record (not user A's, not anyone else's).
- The input is not executed: the body does not show `49` for row 5, and does not return the script tag of row 3 as working HTML.
- The body shows no stack trace, SQL text or file paths.
- The status code is **never 500** (or any 5xx).

**Note**
- Not confirmed yet — ASSUMPTION — verify (Q-005): the exact 4xx for an invalid or unknown user name is not documented. "Never a 5xx, never executed, never leaks data" is a framework rule (CLAUDE.md §3, auth-security §4) and is not an assumption.

**Inputs to try**

| # | userName in the path | Expected status | Pass/Fail |
|---|---|---|---|
| 1 | `qa' OR '1'='1` (SQL injection) | 4xx (400 or 404), no user data | |
| 2 | `qa'; DROP TABLE x; --` (SQL injection) | 4xx (400 or 404), no user data | |
| 3 | `<script>alert(1)</script>` (script tag) | 4xx (400 or 404), not reflected as HTML | |
| 4 | `..%2F..%2Fetc%2Fpasswd` (encoded path traversal) | 4xx (400 or 404), no file content | |
| 5 | `qa-{{7*7}}` (template) | 4xx (400 or 404), no `49` in the body | |
| 6 | `{{longName}}` (`qa-` + 4,000 unicode letters) | 4xx (400, 404 or 414) | |

**Change log**
- 2026-11-24 · APPROVED WITHOUT REVIEW by the user in the Claude Code session ("approve now, skip review"); /qa:review-tests was not run; contract and coverage matrix still DRAFT (Q-006)
