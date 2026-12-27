# Samples

| Item | What |
|---|---|
| `openapi/orders.openapi.yaml` | A dummy Orders API: list, create, get and delete orders, with bearer auth |
| `mock-server.mjs` | A local in-memory version of it: `node samples/mock-server.mjs` → `http://localhost:4010/api`, token `qa-sample-token` |
| `api/` | That document's snapshot and inventory, as `/qa:configure` writes them. Used by the framework self-tests |
| `example-run/` | A complete worked run on the sample, laid out like the project root: approved coverage matrix (16 SC), approved test cases (10 TC), test data (12 DAT), and the generated client, fixtures and spec |

## Try the whole flow on the sample (about 2 minutes)

Do this in a **copy** of the project (it writes generated files):

```bash
cp -r samples/example-run/. .                        # test-cases/, test-data/, docs/coverage/, automation/api/
cat > .env <<'EOF'
QA_ENV_NAME=sample
TEST_ENV_API_URL=http://localhost:4010/api
TEST_ENV_SWAGGER_FILE=samples/openapi/orders.openapi.yaml
QA_ALLOWED_HOSTS=localhost
QA_AUTH_TYPE=api_key
QA_API_TOKEN=qa-sample-token
DB_ACCESS=none
EOF
node samples/mock-server.mjs &                       # the sample API
python scripts/check_env.py                          # READY
python scripts/swagger_inventory.py                  # docs/api/ — EP-001..EP-004
python scripts/check_test_cases.py                   # 0 errors, 0 warnings
cd automation && npm run test:api && cd ..           # 20 passed, 1 skipped (TC-010 needs a user B)
python scripts/check_traceability.py                 # 4/4 endpoints covered, 10/10 cases automated, no gaps
```

Or let the agents do it: after copying the files and writing `.env`, run
`/qa:run from:automate` in Claude Code.

To start from scratch on the sample instead, skip the copy and run
`/qa:run` (it stops at the approval gates).
