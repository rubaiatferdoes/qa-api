---
description: 'Step 3b — build dummy test data (DAT-) for the approved test cases: valid, negative, boundary and security records with limits from the Swagger'
argument-hint: '[subset: TC-… | tag:<tag>] [allow-draft]'
---

Build test data for: $ARGUMENTS

Launch the `qa-test-data-factory` agent (Agent tool, `subagent_type: qa-test-data-factory`) with the
arguments above as its prompt, plus the project root path. It follows
`CLAUDE.md` and its preloaded skills. Wait for it, then show its report as
it is — counts, findings, questions — and the next command it names.


