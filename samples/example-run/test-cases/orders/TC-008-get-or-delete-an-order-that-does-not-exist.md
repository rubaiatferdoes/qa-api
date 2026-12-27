---
id: TC-008
title: Get or delete an order that does not exist
endpoints: [EP-003, EP-004]
scenarios: [SC-011, SC-014]
tag: orders
type: not-found
priority: P2
user: A
expected_status: [404]
db_check: no
data: []
status: approved
---

# TC-008: Get or delete an order that does not exist

**Preconditions**
- Get user A's token: run `python scripts/get_api_token.py --raw` and send it as `Authorization: Bearer <token>` on every call.

**Test data**
None.

**Steps**
1. Send `GET <API base URL>/orders/999999999`.
2. Send `DELETE <API base URL>/orders/999999999`.

**Expected result**
Both answer 404; the GET body is an ErrorResponse with a `message`. Never a 5xx.

**Notes**
- none

## Change log

| Date | Change | By |
|---|---|---|
| 2026-11-17 | approved (worked example) | example |
