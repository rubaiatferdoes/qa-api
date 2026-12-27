# Endpoint inventory

> Generated 2026-11-17 by `scripts/swagger_inventory.py` from OpenAPI 3.0.3 (`orders.openapi.yaml`). Do not edit — re-run `/qa:configure`. Full detail: `endpoint-inventory.json`.

Base URL: from --base-url (the value lives in `.env`, `TEST_ENV_API_URL`).

| EP | Status | Method | Path | Tag | Auth | Parameters (* required) | Request body | Responses | Scenario hints | Flags |
|---|---|---|---|---|---|---|---|---|---|---|
| EP-001 | active | GET | `/orders` | orders | yes (bearerAuth) | limit (query; type=integer, minimum=1, maximum=100)<br>status (query; type=string, enum=['NEW', 'SHIPPED', 'CANCELLED']) | — | 200 400 401 | positive, negative-validation, boundary, authentication | — |
| EP-002 | active | POST | `/orders` | orders | yes (bearerAuth) | — | `OrderCreate` · required: customerName, quantity | 201 400 401 | positive, negative-validation, boundary, authentication, content-type, data-persistence | — |
| EP-003 | active | GET | `/orders/{id}` | orders | yes (bearerAuth) | id* (path; type=integer, minimum=1) | — | 200 401 404 | positive, negative-validation, boundary, authentication, authorization, not-found | — |
| EP-004 | active | DELETE | `/orders/{id}` | orders | yes (bearerAuth) | id* (path; type=integer, minimum=1) | — | 204 401 404 | positive, negative-validation, boundary, authentication, authorization, not-found, data-persistence | — |

**4 operations** — 4 active, 0 out of scope, 0 deprecated. Housekeeping dropped: GET /health (/health).
