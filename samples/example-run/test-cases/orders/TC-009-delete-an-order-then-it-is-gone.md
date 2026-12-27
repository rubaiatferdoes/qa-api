---
id: TC-009
title: Delete an order, then it is gone
endpoints: [EP-002, EP-003, EP-004]
scenarios: [SC-013]
tag: orders
type: positive
priority: P1
user: A
expected_status: [204, 404]
db_check: no
data: []
status: approved
---

# TC-009: Delete an order, then it is gone

**Preconditions**
- Get user A's token: run `python scripts/get_api_token.py --raw` and send it as `Authorization: Bearer <token>` on every call.

**Test data**
A unique customer name starting with `qa-` (the automation makes one per run).

**Steps**
1. Create an order: `POST <API base URL>/orders` with body `{"customerName": "<a unique qa- name>", "quantity": 1}`.
2. Send `DELETE <API base URL>/orders/<id>`.
3. Send `GET <API base URL>/orders/<id>`.

**Expected result**
Step 2 answers 204 with an empty body; step 3 answers 404.

**Notes**
- none

## Change log

| Date | Change | By |
|---|---|---|
| 2026-11-17 | approved (worked example) | example |
