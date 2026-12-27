---
name: coverage-analysis
description: Turn the endpoint inventory into a coverage matrix — one SC- scenario per thing worth testing on each endpoint (positive, negative validation, boundary, authentication, authorization, not-found, content-type, persistence, contract), each with its technique, documented source, expected outcome class and priority. Use for /qa:coverage or when judging whether an API's test scope is complete.
---

# Coverage Analysis (Step 2a)

**Goal:** the smallest set of scenarios that covers every documented
behaviour and every important risk of each in-scope endpoint. The matrix
is what test cases are generated from, and what "complete" is measured against.

**Input:** `docs/api/endpoint-inventory.json` (active endpoints in the subset),
`docs/api/openapi.snapshot.json` for detail, `docs/inputs/` for business rules.
**Output:** `docs/coverage/coverage-matrix.json` (for scripts) and
`coverage-matrix.md` (for people), same content, `Status: DRAFT`.

## 1. Scenario categories — from the inventory's `scenario_hints`

| Category | When | Technique | Expected outcome class |
|---|---|---|---|
| `positive` | always | happy path with all required + typical optional values | documented 2xx |
| `negative-validation` | required fields/params, enum, pattern, format, wrong type | equivalence partitioning — one scenario per invalid class (missing required, wrong type, not in enum, bad format) | documented 4xx (usually 400/422) |
| `boundary` | min/max length, minimum/maximum, min/maxItems | boundary values: min-1, min, max, max+1 (one scenario per limit pair) | 2xx at min/max, 4xx outside |
| `authentication` | `auth_required` | missing / empty / malformed / invalid token (one scenario, data-driven) | 401 |
| `authorization` | auth + a path id | user B reaches user A's record; a role without the right | 403 or 404 (documented one; else Q-) |
| `not-found` | path parameter | id that does not exist; id of a deleted record | 404 |
| `content-type` | request body | wrong Content-Type; malformed JSON | 4xx (415/400) |
| `persistence` | POST/PUT/PATCH/DELETE | write then read back in a fresh GET; delete then GET → 404 | stored = sent; gone after delete |
| `contract` | every 2xx with a schema | response body matches the documented schema (folded into the positive scenario, not a separate one unless the schema is complex) | schema-valid |
| `security` | string inputs | injection / oversized input (`auth-security` §4) — one per endpoint with free-text fields | 4xx or stored safely, never 5xx |

A category the documents do not settle (e.g. 403 vs 404 for another user's
record, no 4xx documented) still gets its scenario — with outcome
`ASSUMPTION — verify (Q-nnn)`.

## 2. Priority

| Priority | Scenario |
|---|---|
| P0 | positive path of a core operation; persistence of a create |
| P1 | authentication, authorization, security, persistence of update/delete |
| P2 | negative validation, boundary, not-found |
| P3 | content-type, rare edge cases |

Raise a scenario one level when `config/scope.json` lists its tag under
`critical_tags`.

## 3. Keep it lean

- One scenario per invalid **class**, not per field value — the test case
  becomes data-driven.
- Max 6 negative/boundary scenarios per operation; park the rest in the
  matrix's "Parked" section with a reason.
- GET-only list endpoints: positive + query validation + auth is usually enough.

## 4. JSON format

```json
{
  "status": "draft",
  "generated": "YYYY-MM-DD",
  "scenarios": [
    { "id": "SC-001", "endpoint": "EP-002", "category": "positive",
      "description": "Create an order with all required fields",
      "technique": "equivalence partitioning (valid class)",
      "expected": "201, body matches Order schema",
      "source": "openapi: POST /orders responses.201",
      "priority": "P0", "status": "active" }
  ]
}
```

`source` cites where the expected outcome comes from (`openapi: <path> <part>`
or `docs/inputs/<file> §<section>`), or `Q-nnn`.

## 5. Markdown

`> Status: DRAFT` line, a per-endpoint summary table (EP · method · path ·
scenarios by category · gaps), then the full scenario table (the JSON's
fields), a "Parked" table and "Open questions". Finish with the self-check:

- [ ] every active endpoint in scope has a `positive` scenario
- [ ] every `auth_required` endpoint has an `authentication` scenario
- [ ] every write operation has a `persistence` scenario
- [ ] every documented constraint is covered by a `negative-validation` or `boundary` scenario, or parked with a reason
- [ ] no scenario expects a 5xx
