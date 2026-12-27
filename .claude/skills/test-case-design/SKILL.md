---
name: test-case-design
description: Write manual API test cases from the approved coverage matrix and the Swagger — one Markdown file per TC- case, grouped by Swagger tag, each runnable by hand (token, full request, expected status and body, cleanup) and traceable to its EP- and SC- ids, with tag indexes and an overall index. Use when writing or revising API test cases.
---

# Test Case Design (Step 2b)

**Goal:** every scenario in the approved coverage matrix becomes a test
case a junior QA can run by hand with Postman or curl, and the automation
can convert without guessing.

**Input:** `docs/coverage/coverage-matrix.json` (approved), the inventory and
snapshot in `docs/api/`, `docs/inputs/` where present.
**Output:**

```
test-cases/
├── README.md                      overall index — templates/overall-index-template.md
└── <tag-slug>/                    one folder per Swagger tag (untagged → untagged/)
    ├── README.md                  tag index — templates/tag-index-template.md
    └── TC-014-create-order-quantity-boundary.md   — templates/tc-template.md
```

## 1. One case per scenario — written like a manual test case

- **One scenario = one case.** Several similar inputs of the same scenario
  (e.g. three invalid values of one field, several bad tokens) stay in ONE
  case: a numbered "Inputs to try" table, one row per input, each with its
  expected status and an empty Pass/Fail column. Scenarios of the same
  endpoint and category with identical steps may share one case.
- **Plain words.** A junior QA must run it in Postman without asking. Short
  sentences, no framework jargon ("data-driven", "fixture", "contract",
  "5xx" alone — write "never 500 (or any 5xx)").
- **The base request lives in the tag README.** `test-cases/<tag>/README.md`
  has "How to get a token" and one "Base request" per endpoint (method,
  `<API base URL>/path`, headers, full example body). A case says which base
  request to open and lists **only the values it changes**.
- A case must be **independent**: it creates what it needs, never relies on
  another case's data or order, and deletes what it created.

## 2. Front matter (exact — scripts read it)

```yaml
id: TC-014
title: Create order rejects quantity outside 1-99
endpoints: [EP-002]          # every operation the case calls (setup included)
scenarios: [SC-007, SC-008]  # the coverage rows it covers
tag: orders
type: boundary               # positive | negative | boundary | authentication | authorization | not-found | contract | persistence | security
priority: P2
user: A                      # A, B, or none (no token)
expected_status: [400, 201]  # every status the case expects, across its rows
db_check: no                 # yes when the case has a DB expectation (filled by /qa:validate-db)
data: []                     # DAT- ids, filled by /qa:test-data
status: draft
```

## 3. Writing the body (follow `templates/tc-template.md` exactly)

- **Line under the title:** Priority (High P0/P1, Medium P2, Low P3) · Type ·
  Endpoint (EP- + name) · Scenario (SC-).
- **Precondition:** bullet list. Token ("see How to get a token in this
  folder's README") and which base request to open; any record to create first.
- **Test data:** bullets, only the fields this case sets or changes, with a
  short reason in brackets when useful ("100 (max is 99)").
- **Steps:** numbered, one short action each ("Set productNm to …", "Click
  **Send**", "Look at the status code"). Last step: cleanup.
- **Expected result:** bullets the tester can tick: the exact status code
  with its name ("**400 Bad Request**"), what the body must show, and for
  negative cases "never 500 (or any 5xx)". Never "works correctly".
- **Note:** one line per unconfirmed point: `Not confirmed yet — ASSUMPTION —
  verify (Q-nnn): <reason>`. Otherwise "none".
- No URLs, tokens or passwords; no "Actual result" field (run results live
  in `reports/`).

## 4. Where expected results come from

| Situation | Expected result |
|---|---|
| The Swagger documents it (status, schema, limit, enum) | Copy it exactly; cite it in Notes only when non-obvious |
| `docs/inputs/` documents a business rule | Use it; cite `docs/inputs/<file> §<section>` |
| Only a class is documented (`4XX`, `default`) | The class, plus `ASSUMPTION — verify (Q-nnn)` for the exact code |
| Nothing documents it (e.g. 403 vs 404 for another user's record) | Write the case with `ASSUMPTION — verify (Q-nnn)`; never pick silently |
| A 5xx would be "expected" | Never. A 5xx is always a bug |

## 5. Numbering and indexes

New cases take the next free `TC-` number (`qa-workflow` §3). After writing,
update the tag `README.md` and `test-cases/README.md` (counts, links, the
EP → SC → TC table).

## 6. Self-check before finishing

- [ ] every active scenario in scope is listed by ≥1 case
- [ ] every case calls only endpoints in its `endpoints:` and is independent
- [ ] every case ends with a cleanup step for what it created
- [ ] every case uses the template's sections (Precondition, Test data, Steps, Expected result, Note, and "Inputs to try" when it has several inputs)
- [ ] the tag README has "How to get a token" and a "Base request" for every endpoint used
- [ ] no case expects a 5xx; every negative case also says "and never a 5xx"
- [ ] expected statuses are documented for that operation, or carry a Q-
- [ ] `python scripts/check_test_cases.py` shows no errors except ones the
      reviewer must decide (list them)
