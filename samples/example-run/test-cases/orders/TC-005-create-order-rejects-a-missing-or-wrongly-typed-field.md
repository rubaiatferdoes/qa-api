---
id: TC-005
title: Create order rejects a missing or wrongly typed field
endpoints: [EP-002]
scenarios: [SC-005]
tag: orders
type: negative
priority: P2
user: A
expected_status: [400]
db_check: no
data: [DAT-005, DAT-006]
status: approved
---

# TC-005: Create order rejects a missing or wrongly typed field

**Preconditions**
- Get user A's token: run `python scripts/get_api_token.py --raw` and send it as `Authorization: Bearer <token>` on every call.

**Test data**
See the table at the end.

**Steps**
1. Send `POST <API base URL>/orders` with header `Content-Type: application/json` and the body from the row.
2. Clean up: if a row answered 201 (a bug), delete that order.

**Expected result**
Each row answers 400 with an ErrorResponse body (`message`), and never a 5xx.

**Notes**
- none

## Test data

| Row | Input | What should happen | DAT |
|---|---|---|---|
| 1 | no `customerName`: `{"quantity": 2}` | 400 | DAT-005 |
| 2 | `quantity` as text: `{"customerName": "<qa- name>", "quantity": "two"}` | 400 | DAT-006 |

## Change log

| Date | Change | By |
|---|---|---|
| 2026-11-17 | approved (worked example) | example |
