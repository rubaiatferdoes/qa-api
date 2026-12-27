# Generated API automation

Written by `/qa:automate` per the `api-automation-standards` skill (§3a, plain Page-Object style).
Import the framework from `../framework/index.js`; never edit `../framework/`.

## Structure

```
api/
├── endpoints/userEndpoints.ts       paths + fixed headers of the Sentinel "User" service (like locators) — no URLs
├── clients/UserClient.ts            one class per resource, one short method per call (like a page object)
├── data/testValues.ts               fills test-data placeholders ({env:…}, {runtime:…}, DAT-008, DAT-028); reads JSON bodies
├── expectations.ts                  the two shared checks: expectNoServerError, expectNoTechnicalDetails
├── fixtures.ts                      adds userClient (user A's token) to `test`
└── tests/user/retrieve-user.api.spec.ts   EP-001 — TC-001..TC-007, TC-009, TC-010
```

Base URL: `TEST_ENV_API_URL_SENTINEL` in `.env`. Test values: `test-data/*.json` through the `dat` fixture.

## How to read a test

1. One `test.describe('[TC-nnn] …')` per manual case (`test-cases/user/TC-nnn-*.md`); a case with several inputs has a small `rows` table and one test per row.
2. Each `// comment` says the step in plain words; the line under it does it (one client call).
3. The `expect(...)` lines at the end are the expected result; `// Not confirmed yet (Q-nnn)` marks an assumption, and the same Q- is in the failure message.
