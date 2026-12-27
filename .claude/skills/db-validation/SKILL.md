---
name: db-validation
description: Database validation for API tests — derive expected DB effects (DBX-) only from documents, read the live schema read-only, compare it with the documented limits, check state before and after each write operation with the tracer method, check relationships, constraints and orphans, and clean up only with explicit approval. Use for /qa:validate-db or whenever API results must be checked in the database.
---

# Database Validation (Step 5)

**The database is read-only for QA.** Tests change data through the API;
the database is where we check it was stored correctly. The one write is
the guarded cleanup in §6.

## 1. Entry check

| Situation | Action |
|---|---|
| `DB_ACCESS=none` | Stop cleanly — a supported mode. Report "no database access; DB stage OUT" and the cheapest asks (a read-only user, a schema export in `docs/inputs/`) |
| Settings incomplete | Stop; name the missing variables |
| `npm run db:ping` reports write grants | Stop — Sev-1 environment risk: the read-only user can write |
| Connected | Continue |

## 2. Expected DB effects — documented only

Write `database/db-expectations.md` (`> Status: DRAFT`), one row per expected effect:

```markdown
| DBX | EP | Test cases | Expected effect | Source | Status |
|---|---|---|---|---|---|
| DBX-001 | EP-002 | TC-012 | one row in the table holding orders, name = the sent customerName, status NEW | docs/inputs/data-model.md §Orders | documented |
| DBX-002 | EP-004 | TC-016 | the order row is gone (hard delete) — or flagged deleted? | none | Q-005 |
```

- **Source** must be a document (`docs/inputs/…`, the Swagger's descriptions
  or `x-` extensions). No source → the row says `Q-nnn`; it is **not
  asserted** until a person answers.
- **Observed** behaviour (what the tracer found, §4) is recorded in the
  "Observed" column of `db-validation-report.md` as `observed — needs
  approval`. It becomes an expectation only when a person approves it.
- Table and column names are filled in from the live catalog, never guessed.

## 3. Schema check — `database/schema-check.md`

Read the live catalog (`readCatalog`: tables, columns with type/length/
nullability, PKs, FKs) and compare it with the documented limits in the
inventory:

| Field (EP / schema) | Documented | Column | Verdict |
|---|---|---|---|
| OrderCreate.customerName | maxLength 50 | `orders.customer_name varchar(40)` | ❌ names of 41–50 chars will fail in the DB — likely 5xx; propose BUG- |

A column shorter than the documented limit is the classic hidden 5xx.

## 4. Before / after — the tracer method

Every record a test creates carries a unique `qa-` value, so a write can be
found without scanning tables or a quiet environment:

1. **Before** — for update/delete, read the known row by primary key (`readRowByPk`).
2. **Act** — through the API only.
3. **Locate** — `locateTracer(db, catalog, qaName)` finds table + column.
4. **Walk** — `childRowsOf` follows foreign keys to child rows.
5. **After** — re-read by primary key; `diffRow(before, after)` → INSERT / UPDATE / DELETE / UNCHANGED.

Record how each effect was established (tracer, FK walk, row diff) and
whether it matches its DBX- row: `match`, `mismatch` (→ BUG-), `observed — needs approval`.

## 5. Generated code (`automation/db/`, per `api-automation-standards`)

- `queries/<tag>.queries.ts` — named, parameterized SELECTs only (`$1` style; works for postgres and mysql).
- `DbVerifier.ts` — business questions (`orderRow(name)`, `orphanOrderLines()`), no `expect`.
- DB steps inside API tests: `await db.check('order row saved', async (verify) => …)` — skipped (only that step) when `DB_ACCESS=none`. Tag `@db`; set the case's `db_check: yes`.
- Standalone integrity specs `db/tests/<area>.db.spec.ts`: no orphans (child rows whose FK parent is gone), unique constraints hold, no leftover `qa-` rows older than a day. `test.skip(!ENV.dbEnabled, 'DB_ACCESS=none')`.

Only rows whose value starts with the data prefix; never read real customer data beyond counts.

## 6. Cleanup — destructive, approval required

API cleanup (fixtures) is always first. For leftovers only:

1. `npm run db:cleanup:dry-run` — lists every table/column/count starting with the prefix and a **plan id**. Read-only.
2. Show the list to the user and ask for approval of that plan id. Record it in `docs/approvals.md`.
3. Only then, with `DB_CLEANUP_APPROVED=true` and the separate `DB_CLEANUP_USER` set by the user:
   `npm run db:cleanup -- --confirm <plan id>`. A changed dataset changes the plan id and is refused.

Never delete anything else, never run cleanup without an approval in this conversation.

## 7. Report — `database/db-validation-report.md`

Schema-check verdicts, each DBX- with its result and evidence (masked), the
observed-but-unapproved effects, integrity results, cleanup status, and the
`Q-`/`BUG-` raised.
