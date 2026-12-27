# Commands

`/qa:…` → type in Claude Code. `python …` → terminal in `E:\QA-API`. `npm …` → terminal in `automation/`.

## Run in this order

| # | Command | Does |
|---|---|---|
| 0a | Swagger: set `TEST_ENV_SWAGGER_URL=<url>` or `TEST_ENV_SWAGGER_FILE=docs/inputs/<file>.json` in `.env` | Uses the Swagger/OpenAPI directly (JSON or YAML) |
| 0b | Postman: `/qa:import-postman collection:"docs/inputs/<file>.json"` | Postman → OpenAPI (only if no Swagger) |
| 1 | `/qa:configure` | Lists the endpoints (EP-) |
| 2 | `/qa:coverage` | Plans what to test (SC-) |
| 3 | `/qa:generate-tests` | Writes manual test cases (TC-) |
| 4 | `/qa:review-tests` | Reviews and fixes the cases |
| ★ | `approve TC-001..TC-010` | **You** approve the cases |
| 5 | `/qa:test-data` | Builds test data |
| 6 | `/qa:automate` | Writes the Playwright tests |
| 7 | `/qa:report` | Quality report (GO / NO GO) |

`/qa:run` does 1–7 in one go, stopping at ★.

## Useful extras

| Add | Meaning |
|---|---|
| `allow-draft` | Continue without approval (needed while the OpenAPI comes from Postman) |
| `tag:User` · `EP-001` · `TC-001..TC-005` · `P0` | Work on part of the API only |

## Terminal

| Command | Does |
|---|---|
| `python scripts/check_env.py` | Is everything ready? (must say READY) |
| `python scripts/get_api_token.py` | Test the login |
| `python scripts/reset_workspace.py --yes` | Start over (add `--inputs` to also clear `docs/inputs/`) |
| `npm run test:smoke` | Run the main tests first |
| `npm run test:api` | Run all API tests |
| `npm run report` | Open the HTML report |

## New service (another app or port)

Add its base URL to `.env`, e.g. `TEST_ENV_API_URL_SENTINEL=http://<host>:<port>/Sentinel/v1`, then import its collection.
