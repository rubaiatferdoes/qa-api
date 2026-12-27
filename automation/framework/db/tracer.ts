import { query } from './DbClient.js';
import type { DbClient, DbRow } from './DbClient.js';
import type { Catalog } from './catalog.js';

/**
 * The tracer method (`event-definition` §4): every record the framework
 * creates carries a unique `qa-…` name, so a write can be found without
 * diffing the whole schema and without a quiet environment — every query
 * here is scoped to one tracer value or one primary key.
 *
 * Table and column names cannot be bound as parameters, so they are taken
 * ONLY from the catalog read out of `information_schema` and re-checked
 * against it before they reach a statement (`identifier` below). Values
 * are always bound.
 */

// PostgreSQL and MySQL spellings of the text types in information_schema.columns.data_type
const TEXT_TYPES = new Set(['character varying', 'character', 'text', 'varchar', 'char', 'tinytext', 'mediumtext', 'longtext']);
const NAME_LIKE = /^(name|title|slug|label|key|description|login|email)$/i;

export interface TracerHit {
  readonly table: string;
  readonly column: string;
  readonly primaryKey: Record<string, unknown>;
  readonly row: DbRow;
}

export interface ColumnChange {
  readonly column: string;
  readonly before: unknown;
  readonly after: unknown;
}

export type RowVerdict = 'INSERT' | 'UPDATE' | 'DELETE' | 'UNCHANGED';

export interface RowDiff {
  readonly verdict: RowVerdict;
  readonly changes: ColumnChange[];
  /** Columns an INSERT filled with a non-null value. */
  readonly filled: string[];
}

/** Guard: an identifier must exist in the catalog before it is interpolated. */
function identifier(catalog: Catalog, table: string, column?: string): string {
  if (!catalog.tables.includes(table)) {
    throw new Error(`Unknown table "${table}" — not in the ${catalog.schema} catalog`);
  }
  if (column !== undefined && !catalog.columnsOf(table).some((c) => c.column === column)) {
    throw new Error(`Unknown column "${table}.${column}" — not in the ${catalog.schema} catalog`);
  }
  return column === undefined ? `"${table}"` : `"${column}"`;
}

function textColumnsOf(catalog: Catalog, table: string): string[] {
  return catalog
    .columnsOf(table)
    .filter((c) => TEXT_TYPES.has(c.dataType))
    .map((c) => c.column);
}

/**
 * Step 4 — locate: which table and column did the action write the tracer
 * to? Name-like columns are searched first, every other text column only
 * if that finds nothing.
 */
export async function locateTracer(db: DbClient, catalog: Catalog, tracer: string): Promise<TracerHit[]> {
  const nameLikeFirst = await searchColumns(db, catalog, tracer, (column) => NAME_LIKE.test(column));
  if (nameLikeFirst.length > 0) return nameLikeFirst;
  return searchColumns(db, catalog, tracer, (column) => !NAME_LIKE.test(column));
}

async function searchColumns(
  db: DbClient,
  catalog: Catalog,
  tracer: string,
  pick: (column: string) => boolean,
): Promise<TracerHit[]> {
  const hits: TracerHit[] = [];
  for (const table of catalog.tables) {
    const columns = textColumnsOf(catalog, table).filter(pick);
    if (columns.length === 0) continue;
    const where = columns.map((c) => `${identifier(catalog, table, c)} = $1`).join(' OR ');
    const result = await db.run(
      query(`tracer.locate.${table}`, `SELECT * FROM ${identifier(catalog, table)} WHERE ${where}`, [tracer]),
    );
    for (const row of result.rows) {
      const column = columns.find((c) => row[c] === tracer);
      if (!column) continue;
      hits.push({ table, column, primaryKey: primaryKeyOf(catalog, table, row), row });
    }
  }
  return hits;
}

export function primaryKeyOf(catalog: Catalog, table: string, row: DbRow): Record<string, unknown> {
  const columns = catalog.primaryKeyOf(table);
  return Object.fromEntries(columns.map((c) => [c, row[c]]));
}

/** Step 6 — re-read one row by its primary key. `undefined` means it is gone. */
export async function readRowByPk(
  db: DbClient,
  catalog: Catalog,
  table: string,
  primaryKey: Record<string, unknown>,
): Promise<DbRow | undefined> {
  const columns = Object.keys(primaryKey);
  if (columns.length === 0) throw new Error(`No primary key known for "${table}"`);
  const where = columns.map((c, i) => `${identifier(catalog, table, c)} = $${i + 1}`).join(' AND ');
  return db.one(
    query(`tracer.readByPk.${table}`, `SELECT * FROM ${identifier(catalog, table)} WHERE ${where}`, Object.values(primaryKey)),
  );
}

/** Step 5 — walk the foreign keys outward: rows in child tables pointing at this row. */
export async function childRowsOf(
  db: DbClient,
  catalog: Catalog,
  table: string,
  primaryKeyValue: unknown,
): Promise<Array<{ table: string; column: string; rows: DbRow[] }>> {
  const found: Array<{ table: string; column: string; rows: DbRow[] }> = [];
  for (const fk of catalog.childrenOf(table)) {
    const column = fk.columns[0];
    if (!column) continue;
    const result = await db.run(
      query(
        `tracer.children.${fk.table}`,
        `SELECT * FROM ${identifier(catalog, fk.table)} WHERE ${identifier(catalog, fk.table, column)} = $1`,
        [primaryKeyValue],
      ),
    );
    found.push({ table: fk.table, column, rows: result.rows });
  }
  return found;
}

/** Step 6 — the diff that decides INSERT / UPDATE / DELETE / UNCHANGED. */
export function diffRow(before: DbRow | undefined, after: DbRow | undefined): RowDiff {
  if (!before && after) {
    return {
      verdict: 'INSERT',
      changes: Object.entries(after).map(([column, value]) => ({ column, before: undefined, after: value })),
      filled: Object.entries(after)
        .filter(([, value]) => value !== null && value !== undefined)
        .map(([column]) => column),
    };
  }
  if (before && !after) {
    return { verdict: 'DELETE', changes: [], filled: [] };
  }
  if (!before && !after) {
    return { verdict: 'UNCHANGED', changes: [], filled: [] };
  }
  const changes: ColumnChange[] = [];
  for (const [column, value] of Object.entries(after as DbRow)) {
    const previous = (before as DbRow)[column];
    if (String(previous) !== String(value)) {
      changes.push({ column, before: previous, after: value });
    }
  }
  return { verdict: changes.length > 0 ? 'UPDATE' : 'UNCHANGED', changes, filled: [] };
}
