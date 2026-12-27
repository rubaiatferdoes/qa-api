---
name: qa-reporting
description: Write the QA-API quality report — run results by endpoint, priority and type, the EP→SC→TC→test→DB traceability with gaps, failures classified, flaky tests, proposed bugs, open questions, DB results, and a release recommendation. Use for /qa:report or whenever a run summary is needed.
---

# QA Reporting (Step 6)

**Input:** `reports/results.json` (the last Playwright run), `reports/traceability.md`
(run `python scripts/check_traceability.py` first), `docs/reviews/`,
`database/db-validation-report.md`, `docs/bugs/`, `docs/questions.md`,
`config/environment.md`.
**Output:** `reports/quality-report.md` — one page; details stay in the files it links.

## Structure

```markdown
# Quality report — <QA_ENV_NAME> — YYYY-MM-DD
> Run: <start time> · <human-approved / NOT human-approved (allow-draft)>

## Verdict
GO / GO WITH RISKS / NO GO — one sentence why.

## Numbers
| Endpoints in scope | Covered by cases | Scenarios | Cases (approved) | Automated | Passed | Failed | Flaky | Skipped |

## By priority
| Priority | Cases | Passed | Failed |

## Failures
| TC | EP | What failed | Class | Next step |
Class: application bug (→ BUG-) · test script · test data · environment · contract mismatch

## Database
| DBX checked | Matched | Mismatched | Observed — needs approval | Skipped (no DB) |

## Gaps (from traceability)
## Proposed bugs
| BUG | Severity | Title |
## Open questions
| Q | Blocks |
## Next actions
```

## Verdict rules

| Verdict | When |
|---|---|
| NO GO | any P0 failed, any Sev-1 bug, any 5xx, or the run was not human-approved for a release decision |
| GO WITH RISKS | only P2/P3 failures, open Q-s on P1/P2 cases, untested gaps listed |
| GO | every approved P0/P1 case passed, no open Sev-1/Sev-2, no gaps |

## Rules

- Classify every failure; never report "failed" without a class.
- A skipped test is not a pass — count and name skips (no user B, no DB).
- A flaky test (passed on retry) is listed even if the run is green.
- Numbers come from the files; nothing is estimated.
