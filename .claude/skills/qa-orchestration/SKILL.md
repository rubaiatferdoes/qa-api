---
name: qa-orchestration
description: How /qa:run drives the whole QA-API workflow in the user's own session — runs each stage's agent in order, checks each stage's output before the next, stops at the approval gate unless allow-draft, and resumes from any stage. Read by /qa:run.
---

# QA Orchestration

`/qa:run` runs in the user's session (a subagent cannot start other
agents), launching one stage agent at a time with the Agent tool and
checking its result before going on. Everything stays reproducible: the
orchestrator never does a stage's work itself.

## Arguments

| Argument | Meaning |
|---|---|
| `from:<stage>` | Start here (`configure`, `coverage`, `generate-tests`, `review-tests`, `test-data`, `automate`, `validate-db`, `report`). Default `configure` |
| `to:<stage>` | Stop after this stage. Default `report` |
| `allow-draft` | Do not stop at the approval gate; later stages use reviewed-but-unapproved input, and the report says the run is **not human-approved** |
| a subset (CLAUDE.md §7) | Passed to every stage |
| `skip:validate-db` | Leave the DB stage out (it also skips itself when `DB_ACCESS=none`) |

## Procedure

1. **Readiness.** `python scripts/check_env.py`. NOT READY → stop and show
   the table. (Network checks matter here: a run against an unreachable
   API produces nothing but noise.)
2. **Run the stages in order**, from `from:` to `to:`. For each one, launch
   its agent (table in `qa-workflow` §1) with the user's subset and flags,
   wait for it, then verify its output exists before moving on:

   | After | Check | On failure |
   |---|---|---|
   | configure | `docs/api/endpoint-inventory.json` has ≥1 active endpoint | stop |
   | coverage | `docs/coverage/coverage-matrix.json` has a scenario for every active EP | stop |
   | generate-tests | `python scripts/check_test_cases.py` — errors only about review-level issues | continue to review |
   | review-tests | the review verdict | `FAIL` → stop |
   | test-data | `test-data/*.json` exists for every case that needs data | stop |
   | automate | `npm run typecheck` passes and a run happened (`reports/results.json`) | stop; failures are findings, not a stop |
   | validate-db | `database/db-validation-report.md` exists, or the agent reported `DB_ACCESS=none` | continue |
   | report | `reports/quality-report.md` exists | — |

3. **The approval gate** sits after `review-tests`. Without `allow-draft`:
   stop, show the review summary and say exactly what to do:
   "Read `docs/reviews/test-case-review.md`, approve the cases (set
   `status: approved`, or tell me 'approve TC-001..TC-040'), then run
   `/qa:run from:test-data`." The coverage matrix needs approval before
   `generate-tests` the same way — with `allow-draft` both gates are passed.
4. **Never** approve on the user's behalf, run stages in parallel, or skip
   a failed stage silently.
5. **Close** with one table: stage · result · key numbers (EPs, SCs, TCs,
   tests passed/failed, DB checks, bugs proposed) · next action.
