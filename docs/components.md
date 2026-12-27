# Components — reused, adapted, new

QA-API was built from the QMaster framework's QA components, **copied**
(never moved). The original project was not changed. Nothing in this
project references the original's files, so it runs on its own.

## Reused (copied, unchanged or with a small guard added)

| Here | From the original | Change |
|---|---|---|
| `scripts/openapi_endpoints.py` | run-from-swagger's endpoint lister | none: used as the JSON/YAML reader for the inventory |
| `scripts/get_api_token.py` | `scripts/get_api_token.py` | refuses a token URL outside `QA_ALLOWED_HOSTS`; `Bearer` → `Bearer ` |
| `automation/framework/types/api.ts` | `automation/types/api.ts` | none |
| `automation/framework/db/catalog.ts` | `automation/db/catalog.ts` | also skips Flyway's table |
| `automation/framework/db/tracer.ts` | `automation/db/tracer.ts` | MySQL text types |
| `.claude/skills/defect-report/` | `defect-report` skill + bug template | API-only wording, EP-/SC- fields |

## Adapted (made application-independent)

| Here | From | What changed |
|---|---|---|
| `automation/framework/clients/BaseClient.ts` | `api/clients/BaseClient.ts` | host guard, production GET-only guard, configurable auth header/prefix, path parameters, PATCH, cleanup registration, `withToken()` |
| `automation/framework/db/DbClient.ts` | `db/DbClient.ts` | MySQL as well as PostgreSQL, settings as host/port/name, stricter write-keyword guard, protected hook for the guarded cleanup |
| `automation/framework/db/DbSteps.ts` | `db/DbSteps.ts` | generic over the generated verifier |
| `automation/framework/data/testData.ts`, `names.ts` | `utils/testData.ts`, `utils/names.ts` | prefix from `QA_DATA_PREFIX`; tolerates missing data files; new `{qa-name:N}` pattern |
| `automation/framework/validators/schemaValidator.ts` | same | NodeNext imports; OpenAPI formats (`int64`…) accepted |
| `.claude/skills/test-case-design` | `test-case-design` | built from the coverage matrix and Swagger instead of UI discovery; API-runnable cases; EP-/SC- front matter |
| `.claude/skills/api-contract-check` | `api-contract-check` | for any API's Swagger, not a product that generates its own |
| `.claude/skills/auth-security` | `auth-security` | generic: users A/B, OWASP API Top 10, no app-specific screens |
| `.claude/skills/api-automation-standards` | `ts-pom-standards` | API-only; framework vs generated split; contract assertions |
| `.claude/skills/db-validation` | `db-validator` agent rules | documented expectations only (DBX-), MySQL, guarded cleanup |
| `.claude/skills/test-data-design` | `data-factory` agent rules | limits from Swagger constraints |
| `.claude/skills/env-readiness-check` | `env-readiness-check` | built around `scripts/check_env.py`; host and production guards |
| agents `qa-test-case-generator`, `qa-api-automation`, `qa-test-data-factory`, `qa-db-validator`, `qa-reporter` | `test-case-designer`, `api-test-generator` + `api-test-reviewer`, `data-factory`, `db-validator`, `quality-reporter` | Swagger-driven inputs, new folders, one automation agent that generates, runs and stabilizes |

## New

| Component | Why |
|---|---|
| `scripts/swagger_inventory.py` | EP- ids (stable across runs, deprecated when gone), parameters, constraints, auth, bodies, responses, scenario hints, flags |
| `scripts/check_env.py`, `qa_env.py` | readiness, host allowlist, production guard, masking |
| `scripts/check_test_cases.py` | the mechanical half of the review: fields, ids, 5xx, undocumented statuses, duplicates, coverage |
| `scripts/check_traceability.py`, `qa_artifacts.py` | EP→SC→TC→test→DBX→result matrix and gaps |
| `automation/framework/validators/openapi.ts`, `assertions/contract.ts` | contract checks straight from the Swagger: documented status, content type, schema (`$ref`/`allOf`/`nullable`) |
| `automation/framework/auth/apiAuth.ts` | the token logic of `get_api_token.py`, inside the tests (cached, masked) |
| `automation/framework/fixtures/` | `token`, `tokenB`, `api`, `cleanup` (last-first teardown), `qaName`, `dat`, `contract`, `dbClient` |
| `automation/framework/db/DbCleanup.ts`, `cleanup-cli.ts`, `ping.ts` | approval-gated cleanup (dry run → plan id → confirm); write-grant check |
| `automation/framework-tests/` | 17 self-tests: guards, data, contract lookup, DB guards, an end-to-end run on the sample API |
| agents `qa-api-configurator`, `qa-coverage-analyst`, `qa-test-case-reviewer`; skills `qa-workflow`, `qa-orchestration`, `swagger-analysis`, `coverage-analysis`, `test-case-review`, `qa-reporting`; command `/qa:run` | the stages the original did not have: configuration, coverage matrix, test-case review, one orchestrated run |
| `samples/` | dummy Orders API, local mock, complete worked example |

## Left out on purpose

UI discovery and Playwright UI/E2E, the api-requirement chain (definitions,
message pools, mappers, mocks, APIM), deployment, failure healing,
change-impact analysis, PRD analysis. QA-API covers API QA only.

## Verification (2026-11-17)

| Check | Result |
|---|---|
| `npm run typecheck`, `npm run lint` | pass |
| Framework self-tests (`npm run test:framework`) | 17 / 17 pass |
| `swagger_inventory.py` on OpenAPI 3 YAML (sample) and Swagger 2 JSON | pass; `$ref`, `allOf`, body and form parameters, constraints read |
| EP ids on re-run | stable; a removed operation is kept as `deprecated`, a new one gets the next id |
| Worked example in a scratch copy: `check_env` → `swagger_inventory` → `check_test_cases` → generated tests → `check_traceability` | READY · 4 EPs · 0 errors / 0 warnings · **20 passed, 1 skipped** (TC-010: no user B, as designed) · 4/4 EPs covered, 10/10 cases automated, no gaps |
| Stability gate on the example (`--repeat-each=3`) | 60 passed, 3 skipped |
| Cleanup on the example | the sample API held no orders after the run |
| Host guard | a Swagger URL on another host → refused (exit 2); a client call to another host → refused before sending |
| Production guard | `QA_ENV_NAME=production` → NOT READY; when allowed, non-GET refused |
| DB layer without a database | `DB_ACCESS=none` → clean stop; both drivers load (`pg`, `mysql2` reach the connect step); writes, multiple statements and CTE writes refused; a broad cleanup prefix refused |
| Independence | no reference to the original project anywhere |

## Remaining gaps

| Gap | What to do |
|---|---|
| The LLM stages (`/qa:configure` … `/qa:report`) have not been run end to end by the agents yet. The worked example was written by hand to the skills' formats | Run `/qa:run` on the sample, then on a real API; adjust the skills from what they produce |
| Not yet run against a real API or a real PostgreSQL/MySQL database (catalog, tracer, cleanup) | First real run with `DB_ACCESS=readonly`; MySQL's catalog has only had its key query adapted |
| `login` and `client_credentials` token flows were not tested against a live token endpoint | `python scripts/get_api_token.py` on the first real environment |
| Postman collections are not an input (Swagger/OpenAPI only); external `$ref` files are not resolved | Add if needed |
| Spectral linting and Schemathesis fuzzing are documented but not installed | Optional |
