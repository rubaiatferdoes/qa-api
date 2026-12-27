---
description: 'Step 5 — database validation (read-only): documented DB expectations (DBX-), schema vs documented limits, before/after checks with the tracer method, integrity checks; cleanup only after explicit approval'
argument-hint: '[subset: TC-… | EP-… | tag:<tag>]'
---

Validate the database effects of: $ARGUMENTS

Launch the `qa-db-validator` agent (Agent tool, `subagent_type: qa-db-validator`) with the
arguments above as its prompt, plus the project root path. It follows
`CLAUDE.md` and its preloaded skills. Wait for it, then show its report as
it is — counts, findings, questions — and the next command it names.

With `DB_ACCESS=none` the agent stops cleanly — that is a supported mode. Cleanup of leftover rows is shown as a dry run and needs the user's explicit approval of its plan id.
