---
id: TC-001
title: List orders with a valid token
endpoints: [EP-001]
scenarios: [SC-001]
tag: orders
type: positive
priority: P1
user: A
expected_status: [200]
db_check: no
data: []
status: approved
---

# TC-001: List orders with a valid token

**Preconditions**
- Get user A's token: run `python scripts/get_api_token.py --raw` and send it as `Authorization: Bearer <token>` on every call.

**Test data**
None.

**Steps**
1. Send `GET <API base URL>/orders`.

**Expected result**
200. The body is a list (it may be empty); every item has `id`, `customerName`, `quantity` and `status` (one of NEW, SHIPPED, CANCELLED).

**Notes**
- none

## Change log

| Date | Change | By |
|---|---|---|
| 2026-11-17 | approved (worked example) | example |
