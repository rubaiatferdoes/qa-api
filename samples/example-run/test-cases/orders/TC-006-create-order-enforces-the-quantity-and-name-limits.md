---
id: TC-006
title: Create order enforces the quantity and name limits
endpoints: [EP-002, EP-004]
scenarios: [SC-006, SC-007]
tag: orders
type: boundary
priority: P2
user: A
expected_status: [201, 400]
db_check: no
data: [DAT-007, DAT-008, DAT-009, DAT-010, DAT-011, DAT-012]
status: approved
---

# TC-006: Create order enforces the quantity and name limits

**Preconditions**
- Get user A's token: run `python scripts/get_api_token.py --raw` and send it as `Authorization: Bearer <token>` on every call.

**Test data**
See the table at the end.

**Steps**
1. Send `POST <API base URL>/orders` with header `Content-Type: application/json` and body `{"customerName": <name from the row>, "quantity": <quantity from the row>}`.
2. Clean up: delete every order a row created.

**Expected result**
Each row answers as its "What should happen" column says, and no row answers with a 5xx.

**Notes**
- none

## Test data

| Row | Input | What should happen | DAT |
|---|---|---|---|
| 1 | quantity 0 (min − 1) | 400, ErrorResponse | DAT-007 |
| 2 | quantity 1 (min) | 201, Order with quantity 1 | DAT-008 |
| 3 | quantity 99 (max) | 201, Order with quantity 99 | DAT-009 |
| 4 | quantity 100 (max + 1) | 400, ErrorResponse | DAT-010 |
| 5 | customerName 50 characters (max) | 201, Order | DAT-011 |
| 6 | customerName 51 characters (max + 1) | 400, ErrorResponse | DAT-012 |

## Change log

| Date | Change | By |
|---|---|---|
| 2026-11-17 | approved (worked example) | example |
