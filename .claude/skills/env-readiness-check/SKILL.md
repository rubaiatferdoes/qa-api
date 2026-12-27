---
name: env-readiness-check
description: Check a QA-API test environment before any run — required settings, production guard, allowed hosts, API reachable, Swagger readable, token works for each user, database connection read-only, tools installed — and print a READY / NOT READY table. Use before running tests or when asked whether the environment is ready.
allowed-tools: Bash, Read
---

# Environment Readiness Check

Run `python scripts/check_env.py` (add `--skip-network` for a settings-only
check). It never prints a secret. Show its table and verdict as they are.

| # | Check | Fails when |
|---|---|---|
| 1 | Required settings | `TEST_ENV_API_URL`, a Swagger source, or the auth type's own settings are empty |
| 2 | Environment | `QA_ENV_NAME` looks like production and `QA_ALLOW_PRODUCTION` is not true |
| 3 | Allowed hosts | a configured URL's host is outside `QA_ALLOWED_HOSTS` |
| 4 | API reachable | network error, or a 5xx on the base URL (any other status means it is up) |
| 5 | Swagger readable | not reachable or not a Swagger/OpenAPI document |
| 6 | API token | the token request fails (user B missing is only noted: authorization tests will skip) |
| 7 | Database | `DB_ACCESS=readonly` with missing settings, no connection, or a read-only user with write grants |
| 8 | Tools | Node.js or `automation/node_modules` missing (`npm ci` in `automation/`) |

## Rules

- No `.env` → NOT READY: "Copy `.env.example` to `.env` and fill it in."
- A check that cannot run because a value is missing is `SKIPPED` with the
  reason — never PASS.
- For details on a token failure: `python scripts/get_api_token.py` (masked).
- Never print, copy or log `.env` values; the user edits `.env` themselves.
