# QA-API — Shared Rules

An agent-driven QA framework for **any** REST API: Swagger/OpenAPI in,
reviewed manual test cases, Playwright (TypeScript) API automation and
database validation out. Every agent, skill and command relies on this
file; none repeats it.

The application under test is whatever `.env` points at. Nothing in this
project may name a specific application, host, token or database.

## 1. Safety rules (never break these)

- **Only the configured test environment.** Every URL the framework calls —
  Swagger, API, token endpoint — must have its host in `QA_ALLOWED_HOSTS`
  (empty = the hosts of `TEST_ENV_API_URL`, every `TEST_ENV_API_URL_<NAME>`,
  `TEST_ENV_SWAGGER_URL` and `QA_AUTH_TOKEN_URL`). `scripts/check_env.py` and `automation/framework/config/env.ts`
  enforce this. A host outside the list is refused, never "tried once".
- **Never production.** `QA_ENV_NAME` containing `prod` is refused unless
  `QA_ALLOW_PRODUCTION=true` — and even then only read-only (GET) tests run.
- **Dummy data only.** Everything a test creates is named with the
  `QA_DATA_PREFIX` (default `qa-`), e.g. `qa-tc014-lz3k9a-w2-x7f1`, and is
  deleted again through the API by the test's own fixture. Never touch a
  record you did not create.
- **The database is READ-ONLY by default.** Only the application writes.
  The one exception is the guarded cleanup in §6.
- **Destructive operations need explicit approval.** A DELETE against data
  the test did not create in that same run, a bulk action, or any database
  write: stop, show exactly what would be affected (dry run), and ask. The
  answer is recorded in `docs/approvals.md` so each kind is asked once.
- **Secrets come from `.env` only.** Never write a token, password,
  connection string or environment URL into code, docs, reports or test
  data — write the variable name instead. Mask tokens in any output
  (`eyJ...a1b2`).

## 2. What counts as "correct"

| Source | Status |
|---|---|
| **The Swagger/OpenAPI document** (`docs/api/openapi.snapshot.json`) | The documented contract. Expected results come from it |
| **Documents the team adds** (`docs/inputs/`) — business rules, DB docs | Documented rules. Cited where used |
| **What the API actually returned** during a run | **Observation.** Never becomes an expected result on its own |

- An expected result the documents do not settle is an
  `ASSUMPTION — verify (Q-xxx)`, never a guess.
- Swagger, documents and runtime disagreeing is a **finding** (a `Q-` or a
  proposed `BUG-`), never something an agent reconciles by picking one.
- **Undocumented database behaviour is never assumed.** An expected DB
  effect needs a documented source; what a run observes is recorded as
  "observed — needs approval" until a person approves it.

## 3. Testing rules

- A 5xx response is **always a bug**. No test ever expects one; negative
  tests also assert "not 5xx".
- Never weaken an assertion to make a test pass — report the failure.
- A test that passes only on retry is FLAKY: report it and investigate.
- Expected results come from approved test cases, never from a captured
  response.

## 4. IDs (traceability chain)

| Prefix | Meaning | Created by |
|---|---|---|
| `EP-001` | One operation: method + path from the Swagger | `/qa:configure` (inventory script) |
| `SC-001` | One coverage scenario for an endpoint (positive, negative, boundary, auth, authz…) | `/qa:coverage` |
| `TC-001` | One manual test case | `/qa:generate-tests` |
| `REV-001` | One review finding on a test case | `/qa:review-tests` |
| `DAT-001` | One test data record | `/qa:test-data` |
| `DBX-001` | One expected database effect of an operation | `/qa:validate-db` |
| `Q-001` | An open question | any agent |
| `BUG-001` | A proposed defect | any agent, via the `defect-report` skill |

The chain is `EP- → SC- → TC- → test script ([TC-] title, @EP- tag) → DBX- → run result → BUG-`.
`scripts/check_traceability.py` checks it end to end.

IDs are permanent: never renumbered, never reused. A removed item is
marked `deprecated`, never deleted. An endpoint that disappears from the
Swagger keeps its `EP-` id, marked `deprecated`.

## 5. Status and approval

Test cases, coverage matrix, DB expectations: `draft` → `reviewed`
(the reviewer agent passed it) → `approved` (a person approved it) →
`deprecated`. Documents carry `> Status: DRAFT` / `> Status: APPROVED — <name>, YYYY-MM-DD`.

- A stage needs **approved** input. Draft input → stop and name the file,
  unless the arguments say `allow-draft` (the report then says the run is
  not human-approved).
- **Revising a draft:** re-run the command with feedback; revise in place,
  keep the IDs, add a short "Changed in this revision" list.
- **Approved is locked.** Only the data factory fills the `data:` field of
  an approved case.
- Bug reports are proposals: `Status: PROPOSED`. No agent files or closes one.

## 6. Database access

`DB_ACCESS` in `.env`:

| Value | Meaning |
|---|---|
| `none` | No database. DB stages stop cleanly and say so; API tests still run |
| `readonly` | A SELECT-only user. Before/after snapshots and integrity checks run |

Read-only is enforced three times: the user has SELECT rights only,
every query runs in a read-only transaction, and `DbClient` rejects
anything that is not a single SELECT.

**Cleanup exception.** `automation/framework/db/DbCleanup.ts` may delete
rows **whose name starts with the data prefix**, from tables and columns
it reads from the live catalog — only when `DB_CLEANUP_APPROVED=true`,
with the separate `DB_CLEANUP_USER`, after a dry run listing the counts,
and after a person approved that dry run. API cleanup is always tried first.

## 7. Working on a subset

| Select by | Example |
|---|---|
| Endpoint | `EP-003` · `EP-001..EP-010` |
| Tag (Swagger tag) | `tag:orders` |
| Method / path | `method:POST` · `path:/orders` (prefix) |
| Scenario / test case | `SC-014` · `TC-014 TC-020` · `TC-010..TC-015` |
| Priority / type | `P0` · `type:negative` `type:auth` `type:boundary` |

Several of the same kind combine with OR; different kinds with AND.
Agents print the resolved ID list first, then work only on those.
Deprecated items are skipped.

## 8. Folder contract (who writes what)

| Folder / file | Written by |
|---|---|
| `.claude/` agents, skills, commands; `scripts/`; `automation/framework/` | The framework — reusable, never written by a run |
| `config/environment.md` | `/qa:configure` — the resolved settings, masked |
| `config/scope.json` | Humans — which tags/paths are in scope, priority hints |
| `docs/api/` — `openapi.snapshot.json`, `endpoint-inventory.{md,json}` | `/qa:configure` |
| `docs/coverage/coverage-matrix.{md,json}` | `/qa:coverage` |
| `test-cases/<tag>/TC-*.md`, `test-cases/README.md` | `/qa:generate-tests` (the reviewer corrects drafts in place) |
| `docs/reviews/test-case-review.md` | `/qa:review-tests` |
| `test-data/*.json` | `/qa:test-data` |
| `automation/api/` — `clients/`, `schemas/`, `tests/**/*.api.spec.ts` | `/qa:automate` |
| `database/` — `db-expectations.md`, `schema-check.md`, `db-validation-report.md` | `/qa:validate-db` |
| `automation/db/` — `queries/`, `DbVerifier.ts`, `tests/*.db.spec.ts` | `/qa:validate-db` |
| `reports/` — Playwright html/json/junit, `traceability.md`, `quality-report.md` | the test run, `/qa:report` |
| `docs/questions.md`, `docs/bugs/`, `docs/approvals.md` | any agent (append only) |
| `docs/inputs/` | Humans — extra documents (business rules, DB docs) |

Generated artifacts never go into `automation/framework/`, `scripts/` or `.claude/`.

## 9. Pipeline

```
/qa:import-postman   Step 0  (only without a Swagger) Postman collection → draft OpenAPI file
/qa:configure        Step 1  settings, host guard, Swagger snapshot, endpoint inventory (EP-)
/qa:coverage         Step 2a coverage matrix (SC-)
/qa:generate-tests   Step 2b manual test cases (TC-)
/qa:review-tests     Step 3  review + correct the cases (REV-) → a person approves
/qa:test-data        Step 3b test data (DAT-)
/qa:automate         Step 4  Playwright API tests, run, stabilize
/qa:validate-db      Step 5  DB expectations (DBX-), before/after checks, integrity
/qa:report           Step 6  traceability + quality report
/qa:run              all of the above in order (stops at the approval gate unless allow-draft)
```

Each stage runs on its own given approved input; `/qa:run` chains them.

## 10. Writing style

Short sentences, tables and checklists — a junior QA must follow without
asking. State a fact once and link its ID instead of repeating it.
Unknowns are `ASSUMPTION — verify (Q-xxx)`. Keep every document short.
