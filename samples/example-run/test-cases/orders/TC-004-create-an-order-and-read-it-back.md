---
id: TC-004
title: Create an order and read it back
endpoints: [EP-002, EP-003, EP-004]
scenarios: [SC-004, SC-009]
tag: orders
type: positive
priority: P0
user: A
expected_status: [201, 200]
db_check: no
data: []
status: approved
---

# TC-004: Create an order and read it back

**Preconditions**
- Get user A's token: run `python scripts/get_api_token.py --raw` and send it as `Authorization: Bearer <token>` on every call.

**Test data**
A unique customer name starting with `qa-` (the automation makes one per run).

**Steps**
1. Send `POST <API base URL>/orders` with header `Content-Type: application/json` and body `{"customerName": "<a unique qa- name>", "quantity": 2}`.
2. Send `GET <API base URL>/orders/<id from step 1>`.
3. Clean up: send `DELETE <API base URL>/orders/<id>`.

**Expected result**
Step 1 answers 201 with an Order whose `customerName` is the sent name, `quantity` is 2 and `status` is NEW. Step 2 answers 200 with the same values.

**Notes**
- none

## Change log

| Date | Change | By |
|---|---|---|
| 2026-11-17 | approved (worked example) | example |
