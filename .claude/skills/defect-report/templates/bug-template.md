# BUG-<nnn>: [<tag>] <what goes wrong> when <condition>

| Field | Value |
|---|---|
| Severity | Sev-1 / Sev-2 / Sev-3 / Sev-4 |
| Priority | P0 / P1 / P2 / P3 (proposed — lead confirms) |
| Status | PROPOSED — a person decides whether to file it |
| Found by | <agent / person> on YYYY-MM-DD |
| Environment | <QA_ENV_NAME> — never the URL · build <version if known> |
| Client | Playwright API test / curl |
| Test case | TC-<nnn> |
| Endpoint · scenario | EP-<nnn> <METHOD> <path> · SC-<nnn> |
| Reproducible | Always / Intermittent (<x> of <y> runs) |

## Steps to reproduce
1. Get user A's token (`python scripts/get_api_token.py --raw`).
2. Send `<METHOD> <API base URL>/<path>` with body `{…}` (data starts with `qa-`).

## Expected result
<quote the TC- expected result and the Swagger part (EP-) it rests on>

## Actual result
<exact status, body, relevant headers>

## Evidence
- Trace: `reports/artifacts/<…>/trace.zip` (open with `npx playwright show-trace`)
- Request / response (token masked):
```http
POST /orders HTTP/1.1
Authorization: Bearer eyJ...a1b2
Content-Type: application/json

{"customerName": "qa-tc014-…", "quantity": 2}

HTTP/1.1 500 Internal Server Error
```

## Notes (optional)
Suspected cause, related bugs, workaround.
