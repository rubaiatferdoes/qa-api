---
name: defect-report
description: Draft a clear, reproducible bug report (BUG-) for a lead to approve — severity, priority, steps, expected vs actual, masked evidence, and links to the test case, endpoint and scenario. Use when a test finds an application bug, or when asked to log, write or file a defect.
---

# Defect Report

**Goal:** a developer reproduces the bug from the report alone, first try.

**Output:** `docs/bugs/BUG-<nnn>-<short-name>.md` (next free number), from
[templates/bug-template.md](templates/bug-template.md). Written with
`Status: PROPOSED`; a person decides whether it is filed. Never announce a
bug as filed, never close one.

## Before writing

- [ ] Reproduced at least twice on the test environment
- [ ] An **application** bug — not a script, data or environment problem,
      and not a case whose expectation is itself in question (that is a Q-)
- [ ] Not already in `docs/bugs/`
- [ ] Evidence attached from the run: the request and response (tokens
      masked `eyJ...a1b2`), the Playwright trace path

## Severity vs priority

| Severity | Meaning | Example |
|---|---|---|
| Sev-1 Critical | security breach, data loss, core operation down | user B reads user A's record |
| Sev-2 Major | an operation broken, no workaround; any 5xx on valid input | create returns 500 |
| Sev-3 Minor | wrong but with a workaround; contract mismatch | 400 body does not match the documented schema |
| Sev-4 Trivial | cosmetic | typo in an error message |

Priority (P0–P3) is proposed; the lead confirms it.

## Writing rules

- **Title:** `[<tag>] <what goes wrong> when <condition>` — e.g.
  `[orders] POST /orders returns 500 when customerName is 51 characters`.
- **Steps:** numbered calls (method, `<API base URL>/path`, headers, body)
  with the exact `qa-` data used. Never a real host, token or password.
- **Expected:** quote the test case (TC-) and the Swagger part it rests on (EP-).
- **Actual:** exact status, body and headers that matter.
- Facts only; suspicions go under "Notes".
