---
id: TC-002
title: List orders accepts limit 1-100 only
endpoints: [EP-001]
scenarios: [SC-002]
tag: orders
type: boundary
priority: P2
user: A
expected_status: [200, 400]
db_check: no
data: [DAT-001, DAT-002, DAT-003, DAT-004]
status: approved
---

# TC-002: List orders accepts limit 1-100 only

**Preconditions**
- Get user A's token: run `python scripts/get_api_token.py --raw` and send it as `Authorization: Bearer <token>` on every call.

**Test data**
See the table at the end.

**Steps**
1. Send `GET <API base URL>/orders?limit=<limit from the row>`.

**Expected result**
Each row answers as its "What should happen" column says, and no row answers with a 5xx.

**Notes**
- none

## Test data

| Row | Input | What should happen | DAT |
|---|---|---|---|
| 1 | limit 0 (min − 1) | 400, body has `message` | DAT-001 |
| 2 | limit 1 (min) | 200, a list | DAT-002 |
| 3 | limit 100 (max) | 200, a list | DAT-003 |
| 4 | limit 101 (max + 1) | 400, body has `message` | DAT-004 |

## Change log

| Date | Change | By |
|---|---|---|
| 2026-11-17 | approved (worked example) | example |
