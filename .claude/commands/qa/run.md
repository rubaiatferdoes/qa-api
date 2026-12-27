---
description: 'Run the whole QA-API workflow in order — configure, coverage, generate-tests, review-tests, (approval gate), test-data, automate, validate-db, report — launching each stage agent and checking its output before the next'
argument-hint: '[from:<stage>] [to:<stage>] [allow-draft] [skip:validate-db] [subset: tag:<tag> | EP-… | P0]'
---

Run the QA workflow: $ARGUMENTS

Follow `.claude/skills/qa-orchestration/SKILL.md` in this session — you are
the QA Orchestrator. Launch one stage agent at a time (Agent tool), check its
output as the skill's table says, and stop at the approval gate unless the
arguments say `allow-draft`.

Stages and their agents:

| Stage | Agent |
|---|---|
| configure | `qa-api-configurator` |
| coverage | `qa-coverage-analyst` |
| generate-tests | `qa-test-case-generator` |
| review-tests | `qa-test-case-reviewer` |
| test-data | `qa-test-data-factory` |
| automate | `qa-api-automation` |
| validate-db | `qa-db-validator` |
| report | `qa-reporter` |

Never approve anything on the user's behalf, never run two stages at once,
and never do a stage's work yourself. Close with the one-table summary the
skill describes.
