---
description: 'Step 2b — generate manual API test cases (TC-) from the approved coverage matrix: one Markdown file per case, grouped by Swagger tag, runnable by hand and traceable to EP- and SC-'
argument-hint: '[subset: EP-… | SC-… | tag:<tag> | P0 | type:negative] [allow-draft] [feedback to revise drafts]'
---

Generate manual test cases for: $ARGUMENTS

Launch the `qa-test-case-generator` agent (Agent tool, `subagent_type: qa-test-case-generator`) with the
arguments above as its prompt, plus the project root path. It follows
`CLAUDE.md` and its preloaded skills. Wait for it, then show its report as
it is — counts, findings, questions — and the next command it names.

Feedback in the arguments revises existing drafts in place (same ids).
