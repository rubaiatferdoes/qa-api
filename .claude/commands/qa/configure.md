---
description: 'Step 1 — API configuration: check settings and safety guards (allowed hosts, production), read the Swagger/OpenAPI document, write the endpoint inventory (EP- ids) and the masked environment profile'
argument-hint: '[swagger_url:"…" | swagger_file:"…"] [api_url:"…"] — values normally come from .env'
---

Configure the API under test: $ARGUMENTS

Launch the `qa-api-configurator` agent (Agent tool, `subagent_type: qa-api-configurator`) with the
arguments above as its prompt, plus the project root path. It follows
`CLAUDE.md` and its preloaded skills. Wait for it, then show its report as
it is — counts, findings, questions — and the next command it names.

Values given here are used for this run only and never written to a file; to keep them, the user sets them in `.env`.
