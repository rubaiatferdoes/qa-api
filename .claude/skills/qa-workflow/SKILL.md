---
name: qa-workflow
description: The QA-API stage contract — what each stage reads and writes, its entry checks, how IDs are allocated, how a subset is resolved, and how approvals, questions and findings are logged. Preloaded by every QA-API agent; read it before running any /qa:* stage.
---

# QA-API Workflow

## 1. Stages

| Stage | Command | Agent | Reads (must be approved unless `allow-draft`) | Writes |
|---|---|---|---|---|
| 1 Configure | `/qa:configure` | `qa-api-configurator` | `.env`, `config/scope.json` | `config/environment.md`, `docs/api/*` |
| 2a Coverage | `/qa:coverage` | `qa-coverage-analyst` | `docs/api/endpoint-inventory.json`, `docs/inputs/` | `docs/coverage/coverage-matrix.{md,json}` |
| 2b Test cases | `/qa:generate-tests` | `qa-test-case-generator` | coverage matrix (approved), inventory | `test-cases/<tag>/TC-*.md`, indexes |
| 3 Review | `/qa:review-tests` | `qa-test-case-reviewer` | test cases (draft), inventory, coverage | corrected drafts → `reviewed`, `docs/reviews/test-case-review.md` |
| 3b Test data | `/qa:test-data` | `qa-test-data-factory` | approved test cases, inventory | `test-data/*.json` |
| 4 Automate | `/qa:automate` | `qa-api-automation` | approved test cases, test data, snapshot | `automation/api/**`, run results in `reports/` |
| 5 Database | `/qa:validate-db` | `qa-db-validator` | approved test cases, `docs/inputs/`, live catalog | `database/*`, `automation/db/**` |
| 6 Report | `/qa:report` | `qa-reporter` | everything above + `reports/results.json` | `reports/traceability.md`, `reports/quality-report.md` |

Stage 1 has no approval gate (it only reads). Every other stage stops on
missing or draft input and names the file and the command that makes it.

## 2. Entry check (every stage)

1. `python scripts/check_env.py --skip-network` — settings and guards. A
   FAIL on "Allowed hosts" or "Environment" stops every stage.
2. The inputs in the table above exist and are approved (or `allow-draft`).
3. Resolve the subset (CLAUDE.md §7) to a list of IDs, print it, and work
   only on those.

## 3. Allocating IDs

Next free number = highest existing number of that prefix **anywhere in
the project** (including deprecated items) + 1. Never reuse, never
renumber. Find it with `Grep` for the prefix, e.g. `TC-\d+` under
`test-cases/`. `EP-` ids are allocated only by `scripts/swagger_inventory.py`.

## 4. Status

| Item | Field | Lifecycle |
|---|---|---|
| Test case | front matter `status:` | `draft` → `reviewed` → `approved` → `deprecated` |
| Coverage matrix, DB expectations | first line `> Status:` | `DRAFT` → `APPROVED — <name>, YYYY-MM-DD` |
| Bug | `Status:` row | `PROPOSED` (a person decides the rest) |

Only a person sets `approved`. An agent that is told in the conversation
"approve TC-001..TC-020" may set the field, recording who approved and when
in the file's change log.

## 5. Logs every agent appends to (never rewrites)

| File | Row format |
|---|---|
| `docs/questions.md` | `\| Q-007 \| EP-003 \| <question in plain words> \| <who must answer> \| open \|` |
| `docs/approvals.md` | `\| YYYY-MM-DD \| <what was approved, e.g. cleanup plan 3fa1c2…> \| <person> \|` |
| `docs/bugs/BUG-nnn-*.md` | one file per proposed defect (`defect-report` skill) |

Create the file with its header row the first time.

## 6. Traceability rules

- A scenario names exactly one `EP-`. A test case names ≥1 `EP-` and ≥1 `SC-`.
- An automated test's title starts with `[TC-nnn]` and its tags include
  `@EP-nnn` for every endpoint it calls.
- A DB expectation (`DBX-`) names its `EP-` and the `TC-`s that check it.
- `python scripts/check_traceability.py` must show no gap before `/qa:report`
  calls a run complete; any gap is listed in the report, never hidden.

## 7. Revising

Re-running a stage with feedback revises its drafts **in place**: keep IDs,
change only what the feedback touches, add a "Changed in this revision"
list to the stage summary. Approved items are never edited — a change to
one is a new item plus the old one marked `deprecated`.
