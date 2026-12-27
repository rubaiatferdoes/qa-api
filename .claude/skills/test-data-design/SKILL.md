---
name: test-data-design
description: Build dummy test data for approved API test cases — valid, negative, boundary and security records with DAT- ids, every limit taken from the Swagger constraints, runtime patterns for unique names, mapped back to the cases' data fields. Use for /qa:test-data or whenever test data is needed.
---

# Test Data Design (Step 3b)

**Input:** approved test cases (their Test data and "Inputs to try" sections), the inventory's
parameter and body constraints, `auth-security` §4 for attack strings.
**Output:** `test-data/valid-data.json`, `negative-data.json`,
`security-data.json`, `README.md` (`> Status: DRAFT`), and the `data:` field
of each case filled with its DAT- ids (the one edit allowed on an approved case).

## Record format

```json
{ "id": "DAT-004", "endpoint": "EP-002", "field": "quantity", "value": 100,
  "expected": "400 — above maximum 99", "rule": "openapi: OrderCreate.quantity.maximum=99",
  "used_by": ["TC-014"] }
```

- `rule` cites the constraint the value exercises (`openapi: <Schema>.<field>.<keyword>=<value>`)
  or a document (`docs/inputs/<file> §…`). Boundary records come straight
  from the limit: `maxLength: 50` → 50 and 51 characters.
- `field` may be a dotted path (`items[].sku`) or `body` for a whole body.
- A whole request body is a valid `value` (an object) when the case sends one.

## Runtime patterns (filled by `automation/framework/data/testData.ts`)

| Pattern | Becomes | Use for |
|---|---|---|
| `{qa-name}` | `qa-tc014-lz3k9a-w2-x7f1` | anything that must be unique — safe in parallel and on repeat |
| `{qa-name:51}` | a unique prefixed name of exactly 51 characters | length boundaries on name-like fields (still findable and cleanable) |
| `{repeat:k:51}` | 51 × "k" | lengths of fields that need not be unique — never hand-typed long strings |
| `{faker:person.firstName}` | a realistic value, seeded per TC (same every run) | filler that is not under test |

Values that ARE the test (limits, invalid formats, attack strings) are
literal or `{repeat}`, so every run sends exactly the same input.

## Rules

- Never real people, emails (use `@example.com`), card numbers or keys.
- No working secrets: tokens come from `.env` at runtime; security data
  holds only invalid/malformed tokens.
- A limit no document gives stays unknown: write the record with
  `"expected": "ASSUMPTION — verify (Q-nnn)"`, never a round number.
- New records take the next free `DAT-` number; existing records are
  updated in place only when their case changed.
