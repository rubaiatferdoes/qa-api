---
id: TC-010
title: User B cannot read user A's order
endpoints: [EP-002, EP-003, EP-004]
scenarios: [SC-016]
tag: orders
type: authorization
priority: P1
user: B
expected_status: [201, 404]
db_check: no
data: []
status: approved
---

# TC-010: User B cannot read user A's order

**Preconditions**
- Get user A's token: run `python scripts/get_api_token.py --raw` and send it as `Authorization: Bearer <token>` on every call.
- Get user B's token too: `python scripts/get_api_token.py --tenant B --raw`. No user B configured → the case cannot run; say so.

**Test data**
A unique customer name starting with `qa-` (the automation makes one per run).

**Steps**
1. As user A, create an order: `POST <API base URL>/orders` with body `{"customerName": "<a unique qa- name>", "quantity": 1}`.
2. As user B (get B's token with `python scripts/get_api_token.py --tenant B --raw`), send `GET <API base URL>/orders/<id>`.
3. Clean up as user A: `DELETE <API base URL>/orders/<id>`.

**Expected result**
Step 2 answers 404 and the body holds none of A's order data. Never a 200, never a 5xx.

**Notes**
- ASSUMPTION — verify (Q-001): the Swagger documents 404 for GET /orders/{id} but says nothing about other users' orders; 404 (not 403) is assumed so no order's existence leaks.

## Change log

| Date | Change | By |
|---|---|---|
| 2026-11-17 | approved (worked example) | example |
