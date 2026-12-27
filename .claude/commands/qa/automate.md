---
description: 'Step 4 — generate TypeScript Playwright API tests from the approved test cases (status, header, contract/schema and body assertions), run them, classify failures, stabilize (3-run gate), draft bugs'
argument-hint: '[subset: TC-… | tag:<tag> | EP-… | P0] [allow-draft]'
---

Automate and run the API tests for: $ARGUMENTS

Launch the `qa-api-automation` agent (Agent tool, `subagent_type: qa-api-automation`) with the
arguments above as its prompt, plus the project root path. It follows
`CLAUDE.md` and its preloaded skills. Wait for it, then show its report as
it is — counts, findings, questions — and the next command it names.

Generated code goes to `automation/api/`; `automation/framework/` is never edited by a run.
