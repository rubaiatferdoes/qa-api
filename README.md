# QA-API

An agent-driven QA framework for **any REST API**. Give it a Swagger/OpenAPI
document, the test environment's base URL, a way to get a token and
(optionally) a read-only database user. It produces:

1. an endpoint inventory and a coverage matrix
2. reviewed manual test cases
3. Playwright (TypeScript) API automation that runs and is stabilized
4. read-only database validation
5. a traceability matrix and a quality report

**Every command, its arguments and the order to run them: [COMMANDS.md](COMMANDS.md).**

Every step is a Claude Code command, every command runs on its own, and
`/qa:run` chains them all.

```
Swagger ─► /qa:configure ─► /qa:coverage ─► /qa:generate-tests ─► /qa:review-tests ─► (you approve)
             EP- ids          SC- scenarios    TC- cases            REV- findings
        ─► /qa:test-data ─► /qa:automate ─► /qa:validate-db ─► /qa:report
             DAT- records     Playwright tests   DBX- checks         quality report
```

## 1. Setup (once)

Needs: [Claude Code](https://claude.com/claude-code), Node.js 18+ (tested on 24), Python 3.9+ (standard library only).

```bash
cd automation
npm ci                      # or: npm install
npm run test:framework      # the framework's self-tests — 17 should pass, no API needed
cd ..
cp .env.example .env        # then fill it in (see below)
python scripts/check_env.py # READY / NOT READY
```

Database drivers (`pg`, `mysql2`) are optional dependencies. Install only
the one you need if `npm ci` skipped them.

### `.env` — the only place settings live

| What | Variables |
|---|---|
| Environment | `QA_ENV_NAME` (a name containing `prod` is refused unless `QA_ALLOW_PRODUCTION=true`, and then only GET runs) |
| API | `TEST_ENV_API_URL` (required) |
| Swagger | `TEST_ENV_SWAGGER_URL` or `TEST_ENV_SWAGGER_FILE` (one required) |
| Host guard | `QA_ALLOWED_HOSTS`: the hosts the framework may call. Empty = the hosts of the URLs above |
| Token | `QA_AUTH_TYPE` = `none` · `api_key` · `login` · `client_credentials`, plus that type's settings. Check with `python scripts/get_api_token.py` (masked) |
| Users | `QA_TENANT_A_*` = main test user; `QA_TENANT_B_*` = a second user for authorization tests (optional) |
| Database | `DB_ACCESS=none` or `readonly`, `DB_TYPE` (`postgres`/`mysql`), `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_SCHEMA`, `DB_READONLY_USER/PASSWORD` |
| Cleanup (destructive) | `DB_CLEANUP_APPROVED`, `DB_CLEANUP_USER/PASSWORD`. Leave off unless a person approved a dry run |

Never put a URL, token or password anywhere else. `config/scope.json`
narrows the scope: include tags, exclude paths or methods, critical tags.

## 2. Commands

Run them in Claude Code from this folder.

| Command | Step | Agent | Writes |
|---|---|---|---|
| `/qa:configure` | 1. API configuration: settings, guards, Swagger snapshot, endpoint inventory | `qa-api-configurator` | `config/environment.md`, `docs/api/` |
| `/qa:coverage` | 2a. Coverage analysis | `qa-coverage-analyst` | `docs/coverage/coverage-matrix.{md,json}` |
| `/qa:generate-tests` | 2b. Manual test cases | `qa-test-case-generator` | `test-cases/<tag>/TC-*.md` |
| `/qa:review-tests` | 3. Test case review and correction | `qa-test-case-reviewer` | corrected cases, `docs/reviews/` |
| `/qa:test-data` | 3b. Test data | `qa-test-data-factory` | `test-data/*.json` |
| `/qa:automate` | 4. Playwright API tests: generate, run, stabilize | `qa-api-automation` | `automation/api/`, `reports/` |
| `/qa:validate-db` | 5. Database validation | `qa-db-validator` | `database/`, `automation/db/` |
| `/qa:report` | 6. Traceability and quality report | `qa-reporter` | `reports/traceability.md`, `reports/quality-report.md` |
| `/qa:run` | All of the above | the orchestrator (your session) | everything |

**Approval gates.** A person approves two things:

- the coverage matrix, before `/qa:generate-tests`;
- the reviewed test cases, before `/qa:test-data` and `/qa:automate`. Set
  `status: approved`, or tell Claude "approve TC-001..TC-040".

`allow-draft` skips the gates. The report then says the run was **not
human-approved**.

**Subsets.** Any command takes `EP-003`, `tag:orders`, `method:POST`,
`path:/orders`, `TC-010..TC-015`, `P0` or `type:negative` (CLAUDE.md §7).

Examples:

```
/qa:configure
/qa:run to:review-tests                       # analyse, write and review, then stop for approval
/qa:run from:test-data                        # after approving: data, automation, DB, report
/qa:run allow-draft tag:orders                # one tag, end to end, no stops (not human-approved)
/qa:automate TC-014 TC-020                    # (re)generate and run two cases
```

### Running the tests yourself (`automation/`)

| Goal | Command |
|---|---|
| Typecheck and lint | `npm run typecheck` · `npm run lint` |
| All API tests / smoke | `npm run test:api` · `npm run test:smoke` |
| One case / one endpoint / a priority | `npx playwright test --project=api --grep "TC-014"` · `--grep @EP-002` · `--grep @P0` |
| DB checks | `npm run test:db` · `npx playwright test --grep @db` |
| Stability gate | `npm run test:stability` |
| Report | `npm run report` (also `reports/results.json`, `reports/junit.xml` for CI) |
| DB connection | `npm run db:ping` · cleanup: `npm run db:cleanup:dry-run` |

## 3. Project layout

```
E:\QA-API\
├── CLAUDE.md            shared rules every agent follows (safety, truth, IDs, approvals, folders)
├── .claude/
│   ├── agents/qa/       8 stage agents
│   ├── commands/qa/     9 commands (/qa:*)
│   ├── skills/          14 skills: the know-how each agent preloads
│   └── settings.json    allowlist for the scripts and npm commands; .env is not readable
├── scripts/             Python, standard library only: check_env, swagger_inventory, get_api_token,
│                        check_test_cases, check_traceability (+ shared helpers)
├── automation/
│   ├── framework/       REUSABLE: config and guards, auth, BaseClient, contract checks, test data,
│   │                    read-only DB layer, fixtures (never written by a run)
│   ├── framework-tests/ the framework's self-tests (offline + local sample API)
│   ├── api/             GENERATED: clients, fixtures, specs
│   └── db/              GENERATED: DB verifier, queries, DB specs
├── config/              scope.json (yours) · environment.md (generated, masked)
├── docs/                api/ · coverage/ · reviews/ · bugs/ · inputs/ (your documents) · questions.md · approvals.md
├── test-cases/          generated manual test cases, by Swagger tag
├── test-data/           generated dummy data
├── database/            generated DB expectations, schema check, DB report
├── reports/             test runs, traceability, quality report
└── samples/             a dummy Orders API (OpenAPI + local mock) and a complete worked example run
```

Reusable parts (`.claude/`, `scripts/`, `automation/framework/`) and
generated artifacts are kept apart. Starting on another API means a new
`.env` and empty generated folders. Nothing else changes.

## 4. Traceability

`EP-` (Swagger operation) → `SC-` (coverage scenario) → `TC-` (manual case)
→ test titled `[TC-nnn]` and tagged `@EP-nnn` → `DBX-` (DB expectation)
→ run result → `BUG-`. `python scripts/check_traceability.py` prints the
matrix and every gap.

## 5. Try it without a real API

See [samples/README.md](samples/README.md). It runs the whole flow against
a local mock of a dummy Orders API in about two minutes.

## 6. Safety in one paragraph

Only hosts in `QA_ALLOWED_HOSTS` are called. Production is refused, or
limited to GET when explicitly allowed. Test data is dummy and
`qa-`-prefixed, and is deleted by the test that made it. The database is
read-only: one SELECT per query, inside a read-only transaction. The only
database write is a cleanup of `qa-` rows, and it needs a separate user, a
flag in `.env`, a dry run, and a person's approval of that dry run's plan
id. Tokens are masked everywhere. A 5xx is always a bug. Expected results
come from the Swagger and your documents, never from what the API happened
to return.

More: [docs/components.md](docs/components.md) lists what was reused, adapted and built new, with the verification results.
