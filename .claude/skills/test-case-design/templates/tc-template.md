---
id: TC-014
title: Create order with quantity 100 (above the maximum)
endpoints: [EP-002]
scenarios: [SC-008]
tag: orders
type: boundary
priority: P2
user: A
expected_status: [400]
db_check: no
data: []
status: draft
---

# TC-014: Create order with quantity 100 (above the maximum)

Priority: Medium (P2)  ·  Type: Boundary  ·  Endpoint: EP-002 Create order  ·  Scenario: SC-008

<!-- Plain words only. A junior QA must run this in Postman without asking anyone.
     Similar checks of one scenario stay in ONE case: list them in "Inputs to try" (see the end). -->

**Precondition**
- You have a token for user A. (How: see "How to get a token" in this folder's README.)
- In Postman, open the base request "Create order" from this folder's README.

**Test data**
<!-- Only the values this case sets or changes. Everything else stays as in the base request. -->
- customerName = `qa-tc014-<6 random letters>`
- quantity = `100`  (the maximum allowed is 99)

**Steps**
<!-- Short actions a person does. One action per line. Last step is cleanup. -->
1. In the body, set customerName and quantity to the test data values.
2. Click **Send**.
3. Look at the status code and the response body.
4. Cleanup: nothing to delete — the order must not have been created. If it was created (status 201), delete it: send `DELETE <API base URL>/orders/<id from the response>`.

**Expected result**
<!-- What the tester must see. Exact status code, in words they can check. -->
- Status code is **400 Bad Request**.
- The response body has a `message` explaining that quantity is too large.
- The status code is **never 500** (or any 5xx).

**Note**
<!-- Only when something is not confirmed. Otherwise "none". -->
- none

<!-- ONLY when the case tries several inputs (e.g. several wrong values of one field).
     Then Steps say "Repeat steps 1-3 for every row below", and each row is its own Pass/Fail.
     Delete this section for a single-input case. -->
**Inputs to try**

| # | Change in the body | Expected status | Pass/Fail |
|---|---|---|---|
| 1 | quantity = `0` (min is 1) | 400 Bad Request | |
| 2 | quantity = `100` (max is 99) | 400 Bad Request | |
