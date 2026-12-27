---
name: auth-security
description: Security scenarios for any REST API — authentication failures, authorization between two users and roles, object-level access, property-level access, injection and oversized inputs, safe error messages — mapped to the OWASP API Security Top 10 (2023). Use when designing, automating or reviewing security and access tests.
---

# Authentication & Access Security

**Goal:** an authenticated user reaches only what they are entitled to;
an unauthenticated caller reaches nothing. Test environment only; attack
inputs go only at `qa-` data the test created.

## 1. Authentication — every protected operation, data-driven

| Input | How |
|---|---|
| No token | header omitted (`authorizationHeader: null`) |
| Empty token | `Bearer ` |
| Malformed | `Bearer abc`, two segments instead of three, spaces, unicode |
| Invalid | right shape, wrong signature / random value |
| Expired | only when the case documents how to get one |
| Wrong place | token in the query string instead of the header |

Expected: the documented 401 (or the documented class), no data in the
body. A 5xx on a malformed token is a bug, not an auth result.

## 2. Authorization — needs user B (`QA_TENANT_B_*`)

| Check | Expected |
|---|---|
| B reads / changes / deletes A's record by id | the documented 403 or 404 — not documented → `ASSUMPTION — verify (Q-)` |
| B lists records | A's records are not in B's list |
| A role without a right calls an operation that needs it | 403 |
| A request sets an owner / role / id field it should not | ignored or rejected, never applied |

Without user B these cases skip themselves and the report says so.

## 3. OWASP API Security Top 10 (2023)

| OWASP | Scenario |
|---|---|
| API1 Broken Object Level Authorization | §2 — another user's record by id |
| API2 Broken Authentication | §1 |
| API3 Broken Object Property Level Authorization | response leaks internal fields; request sets read-only fields (`readOnly` in the schema) |
| API4 Unrestricted Resource Consumption | oversized strings/arrays (max + large), a page size above the limit → 4xx, never 5xx |
| API5 Broken Function Level Authorization | a normal user on admin operations |
| API8 Security Misconfiguration | error bodies without stack traces, SQL or file paths |
| API9 Improper Inventory Management | deleted record → 404 and gone from lists; deprecated operations still answering |

## 4. Injection inputs (`test-data/security-data.json`)

SQL `' OR '1'='1`, `'; DROP TABLE x; --` · script `<script>alert(1)</script>` ·
path `../../etc/passwd` · template `{{7*7}}` · very long unicode.
Expected: rejected with a clear 4xx, **or** stored as plain text and returned
unchanged — never a 5xx, never executed, never reflected as markup.

## Rules

- What happens on another user's record is a **finding to record**; never
  assume the "right" answer when no document gives it.
- A security failure is at least P1 / Sev-2.
- Mask every token in evidence (`eyJ...a1b2`).
