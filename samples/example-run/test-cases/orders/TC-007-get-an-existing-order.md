---
id: TC-007
title: Get an existing order
endpoints: [EP-002, EP-003, EP-004]
scenarios: [SC-010]
tag: orders
type: positive
priority: P1
user: A
expected_status: [200]
db_check: no
data: []
status: approved
---

# TC-007: Get an existing order

**Preconditions**
- Get user A's token: run `python scripts/get_api_token.py --raw` and send it as `Authorization: Bearer <token>` on every call.

**Test data**
A unique customer name starting with `qa-` (the automation makes one per run).

**Steps**
1. Create an order: `POST <API base URL>/orders` with body `{"customerName": "<a unique qa- name>", "quantity": 3}`.
2. Send `GET <API base URL>/orders/<id from step 1>`.
3. Clean up: send `DELETE <API base URL>/orders/<id>`.

**Expected result**
Step 2 answers 200 with an Order whose `id` is the one created and `quantity` is 3.

**Notes**
- none

## Change log

| Date | Change | By |
|---|---|---|
| 2026-11-17 | approved (worked example) | example |
