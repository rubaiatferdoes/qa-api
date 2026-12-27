---
id: TC-003
title: Every orders operation refuses a missing or bad token
endpoints: [EP-001, EP-002, EP-003, EP-004]
scenarios: [SC-003, SC-008, SC-012, SC-015]
tag: orders
type: authentication
priority: P1
user: none
expected_status: [401]
db_check: no
data: []
status: approved
---

# TC-003: Every orders operation refuses a missing or bad token

**Preconditions**
- No token is needed — the case checks calls without a valid one.

**Test data**
See the table at the end.

**Steps**
1. For each row, call each operation with the header from the row: `GET <API base URL>/orders`, `POST <API base URL>/orders` (body `{"customerName": "qa-auth", "quantity": 1}`), `GET <API base URL>/orders/1`, `DELETE <API base URL>/orders/1`.
2. Nothing to clean up — no call may succeed.

**Expected result**
Every call answers 401 with no order data in the body, and never a 5xx.

**Notes**
- none

## Test data

| Row | Input | What should happen | DAT |
|---|---|---|---|
| 1 | no Authorization header | 401 |  |
| 2 | `Authorization: Bearer ` (empty) | 401 |  |
| 3 | `Authorization: Bearer not.a.token` | 401 |  |

## Change log

| Date | Change | By |
|---|---|---|
| 2026-11-17 | approved (worked example) | example |
