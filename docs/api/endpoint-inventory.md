# Endpoint inventory

> Generated 2026-11-24 by `scripts/swagger_inventory.py` from OpenAPI 3.0.3 (`openapi.from-postman.json`). Do not edit — re-run `/qa:configure`. Full detail: `endpoint-inventory.json`.

Base URL: each endpoint's **Base URL** column names the `.env` variable it is called on (`TEST_ENV_API_URL` by default, `TEST_ENV_API_URL_<NAME>` for an extra service). The values live in `.env`.

| EP | Status | Method | Path | Base URL | Tag | Auth | Parameters (* required) | Request body | Responses | Scenario hints | Flags |
|---|---|---|---|---|---|---|---|---|---|---|---|
| EP-001 | active | GET | `/User/RetrieveByUserName/{userName}` | `TEST_ENV_API_URL_SENTINEL` | User | yes (bearerAuth) | userName* (path; type=string)<br>X-App-Id* (header; type=string)<br>X-Function-Id* (header; type=string)<br>X-Function-Name* (header; type=string)<br>X-User-Id* (header; type=string)<br>branchId* (header; type=string) | — | 200 401 | positive, negative-validation, authentication, authorization, not-found | 2xx without a response schema |

**1 operations** — 1 active, 0 out of scope, 0 deprecated. Housekeeping dropped: none.
