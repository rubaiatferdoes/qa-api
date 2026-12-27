---
name: api-contract-check
description: Check that the API's Swagger/OpenAPI document is valid and that the running API behaves as documented — statuses, content types, response schemas, undocumented fields — and decide what a mismatch means. Use when automating or reviewing contract checks, or when a test case, the Swagger and the API disagree.
---

# API Contract Check

Three things are compared; the **approved test case** is the truth for
what the test expects, the Swagger is the documented contract, the
running API is under test:

```
  approved test case   ==   Swagger (documented)   ==   API (runtime)
```

## 1. Is the document itself sound?

`/qa:configure`'s inventory flags the usual problems: no 4xx documented,
2xx without a schema, no security declared, 5xx documented. Optionally lint
it: `npx @stoplight/spectral-cli lint docs/api/openapi.snapshot.json` —
errors are findings for the API owners; warnings go in the report.

## 2. Does every response match? (automated, every test)

`expectContract(response, 'EP-nnn')` from `automation/framework`:

| Check | Fails when |
|---|---|
| Never a 5xx | status ≥ 500 |
| Status documented | the status is not in the operation's `responses` (exact, `4XX` or `default`) |
| Content type | the header differs from the documented media type |
| Body schema | the body does not validate against the documented schema ($refs inlined, `nullable` honoured) |

Also check, where the case asks for it: required fields present, no
undocumented fields leaking internals (stack traces, SQL, file paths,
internal ids), error bodies follow the documented error schema.

## 3. What a mismatch means

| Mismatch | Meaning | Action |
|---|---|---|
| Test case ≠ Swagger | the case is wrong, or the document is | Reviewer finding (REV-) or Q- — never decided by the automation |
| Swagger ≠ API | documentation or runtime bug | Proposed BUG-; say which side the case supports |
| All three differ | the requirement is unclear | Q- first |
| 5xx | always a bug | Proposed BUG- with the request and the (masked) response |

Never make a test pass by copying what the API returned into the expected result.

## 4. Optional fuzzing (test environment only, with approval)

Schemathesis sends many generated requests from the document:
`st run docs/api/openapi.snapshot.json --url "$TEST_ENV_API_URL" -H "<header from get_api_token.py --header>"`.
It creates data that is not `qa-` prefixed and sends a lot of traffic —
ask first and record the approval in `docs/approvals.md`. Any 5xx or
schema mismatch is a finding.
