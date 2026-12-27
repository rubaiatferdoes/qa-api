---
description: 'Step 2a — coverage analysis: turn the endpoint inventory into the coverage matrix of SC- scenarios (positive, negative, boundary, auth, authorization, not-found, persistence, security) with sources and priorities'
argument-hint: '[EP-001..EP-010 | tag:<tag> | method:POST | path:/prefix] [P0]'
---

Analyse coverage for: $ARGUMENTS

Launch the `qa-coverage-analyst` agent (Agent tool, `subagent_type: qa-coverage-analyst`) with the
arguments above as its prompt, plus the project root path. It follows
`CLAUDE.md` and its preloaded skills. Wait for it, then show its report as
it is — counts, findings, questions — and the next command it names.

Needs `docs/api/endpoint-inventory.json` — run `/qa:configure` first. The matrix is written as DRAFT; a person approves it before `/qa:generate-tests` (or pass `allow-draft` there).
