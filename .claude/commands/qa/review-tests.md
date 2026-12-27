---
description: 'Step 3 — review the draft test cases against the Swagger and the coverage matrix (correctness, completeness, independence, duplication, runnability), correct them in place, log REV- findings, give a verdict'
argument-hint: '[subset: TC-… | tag:<tag> | EP-…]'
---

Review test cases: $ARGUMENTS

Launch the `qa-test-case-reviewer` agent (Agent tool, `subagent_type: qa-test-case-reviewer`) with the
arguments above as its prompt, plus the project root path. It follows
`CLAUDE.md` and its preloaded skills. Wait for it, then show its report as
it is — counts, findings, questions — and the next command it names.

After a PASS / PASS WITH CHANGES the cases are `reviewed`. A person approves them (set `status: approved`, or tell Claude "approve TC-001..TC-040") before `/qa:test-data` and `/qa:automate`.
