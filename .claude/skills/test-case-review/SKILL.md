---
name: test-case-review
description: Review manual API test cases before automation — correctness of every expected result against the Swagger, completeness against the coverage matrix, independence, duplication, runnability and wording — correct the drafts in place, log every finding as a REV- row, and give a PASS / PASS WITH CHANGES / FAIL verdict. Use for /qa:review-tests or whenever test cases need a quality gate.
---

# Test Case Review (Step 3)

**Goal:** no wrong, duplicated or unrunnable case reaches automation. The
reviewer fixes what it can in the drafts and names what only a person can
decide.

**Input:** `test-cases/**/TC-*.md` with `status: draft` (or `reviewed`, on a
re-review), the inventory and snapshot, the coverage matrix, `docs/inputs/`.
**Output:** corrected drafts (`status: reviewed`), `docs/reviews/test-case-review.md`.

## 1. Run the mechanical check first

`python scripts/check_test_cases.py --out docs/reviews/test-case-check.md`
— missing fields, unknown ids, 5xx expected, undocumented statuses, vague
results, URLs/tokens in cases, likely duplicates, uncovered scenarios.
Every error it reports is a finding below.

## 2. Then judge what a script cannot

| # | Check | How |
|---|---|---|
| R1 | **Expected status is right** | Compare with the operation's `responses` in the snapshot. Undocumented → the case needs a `Q-`, not a guess |
| R2 | **Expected body is right** | Field names, types, enum values and limits match the schema exactly (`maxLength: 50` → the boundary rows are 50/51, not 49/50) |
| R3 | **Boundary rows are complete** | min-1, min, max, max+1 for each documented limit the scenario names |
| R4 | **Independent** | Creates its own data in Preconditions; no dependency on another case, on run order, or on data that already exists |
| R5 | **Cleans up** | Last step deletes everything it created; a delete case cleans up its parent records |
| R6 | **Runnable by hand** | A junior can run it in Postman: token and base request named in Precondition (both in the tag README), the changed values in Test data, plain numbered Steps, exact status code in Expected result |
| R7 | **Not a duplicate** | Same endpoint, input and expected result as another case → merge into one case (inputs as rows of its "Inputs to try" table) |
| R8 | **Covers its scenarios** | Every `SC-` it lists is really exercised by a step or a data row |
| R9 | **Right user** | Authorization cases use user B against user A's record; authentication cases use no / bad tokens |
| R10 | **Negative cases also say "never a 5xx"** | |
| R11 | **Plain words** | No jargon, no selectors, no framework references; a junior QA can follow it |
| R12 | **Front matter matches the body** | `expected_status` lists every status the body expects; `endpoints` lists every call, setup included |

## 3. Correct, don't just comment

| Finding | Action |
|---|---|
| Wrong value that the Swagger settles (status, limit, enum, field name) | Fix it in the case; log the REV- with the citation |
| Missing cleanup, missing token instructions, missing boundary row | Add it; log it |
| Duplicate | Merge into the older case (keep its id), mark the other `deprecated`; log it |
| Uncovered scenario | Write the missing case (next free `TC-`); log it |
| Expectation no document settles | Do not choose. Add `ASSUMPTION — verify (Q-nnn)`, raise the Q-; log it as `needs decision` |
| Approved case is wrong | Never edit it. Log the REV- as `needs decision` and propose the replacement case |

Each corrected case gets a change-log row (`YYYY-MM-DD · REV-nnn · <what>`)
and `status: reviewed` once it has no open finding. A case with an open
`needs decision` stays `draft`.

## 4. The review file

```markdown
# Test case review
> Reviewed YYYY-MM-DD · <n> cases · verdict: PASS WITH CHANGES

| REV | Case | Check | Finding | Action | Status |
|---|---|---|---|---|---|
| REV-001 | TC-014 | R3 | boundary rows used 49/50 but maxLength is 50 | rows changed to 50/51 (openapi: OrderCreate.customerName) | fixed |
| REV-002 | TC-020 | R1 | expects 403 for another user's order; Swagger documents only 404 | Q-004 raised | needs decision |
```

Then: coverage after review (scenarios covered / total), cases by status,
and the questions a person must answer before approving.

## 5. Verdict

| Verdict | When |
|---|---|
| `PASS` | no findings |
| `PASS WITH CHANGES` | all findings fixed; maybe `needs decision` items that do not block the rest |
| `FAIL` | a scenario cannot be covered, or the mechanical check still has errors after correction |

End with: "Ready for approval: set `status: approved` on the reviewed cases
(or say 'approve TC-001..TC-040'). Then `/qa:test-data`."
