import { DbClient, query } from './DbClient.js';
import type { DbRow } from './DbClient.js';

export interface ColumnInfo {
  readonly table: string;
  readonly position: number;
  readonly column: string;
  readonly dataType: string;
  readonly maxLength: number | null;
  readonly numericPrecision: number | null;
  readonly numericScale: number | null;
  readonly nullable: boolean;
  readonly defaultValue: string | null;
}

export interface KeyInfo {
  readonly table: string;
  readonly name: string;
  /** `p` primary key · `f` foreign key · `u` unique. */
  readonly kind: 'p' | 'f' | 'u';
  readonly definition: string;
  readonly columns: string[];
  readonly referencesTable?: string;
  readonly referencesColumns?: string[];
}

export interface Catalog {
  readonly schema: string;
  readonly tables: string[];
  readonly columns: ColumnInfo[];
  readonly keys: KeyInfo[];
  columnsOf(table: string): ColumnInfo[];
  primaryKeyOf(table: string): string[];
  /** FKs declared ON this table, i.e. the parents it points at. */
  foreignKeysOf(table: string): KeyInfo[];
  /** FKs on OTHER tables pointing AT this one — the FK walk outward. */
  childrenOf(table: string): KeyInfo[];
}

/** Migration-tool bookkeeping (Liquibase, Flyway) — never part of the application schema. */
const INFRASTRUCTURE_TABLES = /^(databasechange|flyway_schema_history)/i;

const columnsQuery = (schema: string) =>
  query(
    'catalog.columns',
    `SELECT table_name, ordinal_position, column_name, data_type,
            character_maximum_length, numeric_precision, numeric_scale,
            is_nullable, column_default
       FROM information_schema.columns
      WHERE table_schema = $1
      ORDER BY table_name, ordinal_position`,
    [schema],
  );

/**
 * Primary/foreign/unique keys. `information_schema.table_constraints` is
 * the portable source, but PostgreSQL only shows a row there to a user who
 * owns the table — a pure SELECT user sees nothing — so this falls back to
 * `pg_catalog`, which SELECT can read. Which source answered is reported
 * by `keySource`.
 */
const constraintsInformationSchemaQuery = (schema: string) =>
  query(
    'catalog.constraints.information_schema',
    `SELECT tc.table_name, tc.constraint_name, tc.constraint_type, kcu.column_name
       FROM information_schema.table_constraints tc
       JOIN information_schema.key_column_usage kcu
         ON kcu.constraint_name = tc.constraint_name
        AND kcu.table_schema = tc.table_schema
      WHERE tc.table_schema = $1
      ORDER BY tc.table_name, tc.constraint_name, kcu.ordinal_position`,
    [schema],
  );

const constraintsPgCatalogQuery = (schema: string) =>
  query(
    'catalog.constraints.pg_catalog',
    `SELECT rel.relname AS table_name,
            con.conname AS constraint_name,
            con.contype AS constraint_type,
            pg_get_constraintdef(con.oid) AS definition
       FROM pg_constraint con
       JOIN pg_class rel ON rel.oid = con.conrelid
       JOIN pg_namespace ns ON ns.oid = rel.relnamespace
      WHERE ns.nspname = $1
        AND con.contype IN ('p', 'f', 'u')
      ORDER BY rel.relname, con.contype, con.conname`,
    [schema],
  );

function parseColumns(definition: string): string[] {
  const inner = /\(([^)]*)\)/.exec(definition)?.[1] ?? '';
  return inner
    .split(',')
    .map((c) => c.trim().replace(/^"|"$/g, ''))
    .filter((c) => c.length > 0);
}

function parseReference(definition: string): { table: string; columns: string[] } | undefined {
  const match = /REFERENCES\s+([\w".]+)\s*\(([^)]*)\)/i.exec(definition);
  if (!match) return undefined;
  return {
    table: (match[1] ?? '').replace(/^"|"$/g, '').split('.').pop() ?? '',
    columns: (match[2] ?? '').split(',').map((c) => c.trim().replace(/^"|"$/g, '')),
  };
}

export interface CatalogReadResult {
  readonly catalog: Catalog;
  /** `information_schema` or `pg_catalog` — which source yielded the keys. */
  readonly keySource: string;
}

/** Read once per run (event-definition §4 step 1) and cached. */
let cached: Promise<CatalogReadResult> | undefined;

export async function readCatalog(db: DbClient): Promise<CatalogReadResult> {
  cached ??= read(db);
  return cached;
}

async function read(db: DbClient): Promise<CatalogReadResult> {
  const schema = db.schema;

  const columnRows = await db.run(columnsQuery(schema));
  const columns: ColumnInfo[] = columnRows.rows
    .filter((r) => !INFRASTRUCTURE_TABLES.test(String(r.table_name)))
    .map((r) => ({
      table: String(r.table_name),
      position: Number(r.ordinal_position),
      column: String(r.column_name),
      dataType: String(r.data_type),
      maxLength: r.character_maximum_length === null ? null : Number(r.character_maximum_length),
      numericPrecision: r.numeric_precision === null ? null : Number(r.numeric_precision),
      numericScale: r.numeric_scale === null ? null : Number(r.numeric_scale),
      nullable: r.is_nullable === 'YES',
      defaultValue: r.column_default === null ? null : String(r.column_default),
    }));

  const { keys, keySource } = await readKeys(db, schema);
  const tables = [...new Set(columns.map((c) => c.table))].sort();

  const catalog: Catalog = {
    schema,
    tables,
    columns,
    keys,
    columnsOf: (table) => columns.filter((c) => c.table === table),
    primaryKeyOf: (table) => keys.find((k) => k.table === table && k.kind === 'p')?.columns ?? [],
    foreignKeysOf: (table) => keys.filter((k) => k.table === table && k.kind === 'f'),
    childrenOf: (table) => keys.filter((k) => k.kind === 'f' && k.referencesTable === table),
  };

  return { catalog, keySource };
}

async function readKeys(db: DbClient, schema: string): Promise<{ keys: KeyInfo[]; keySource: string }> {
  const portable = await db.run(constraintsInformationSchemaQuery(schema));
  if (portable.rowCount > 0) {
    const grouped = new Map<string, KeyInfo & { columns: string[] }>();
    for (const row of portable.rows) {
      const name = String(row.constraint_name);
      const kind = kindOf(String(row.constraint_type));
      if (!kind) continue;
      const existing = grouped.get(name);
      if (existing) {
        existing.columns.push(String(row.column_name));
        continue;
      }
      grouped.set(name, {
        table: String(row.table_name),
        name,
        kind,
        definition: `${row.constraint_type} (from information_schema)`,
        columns: [String(row.column_name)],
      });
    }
    return { keys: [...grouped.values()], keySource: 'information_schema' };
  }

  const fallback = await db.run(constraintsPgCatalogQuery(schema));
  const keys = fallback.rows
    .filter((r: DbRow) => !INFRASTRUCTURE_TABLES.test(String(r.table_name)))
    .map((r: DbRow) => {
      const definition = String(r.definition);
      const reference = parseReference(definition);
      return {
        table: String(r.table_name),
        name: String(r.constraint_name),
        kind: String(r.constraint_type) as 'p' | 'f' | 'u',
        definition,
        columns: parseColumns(definition),
        referencesTable: reference?.table,
        referencesColumns: reference?.columns,
      };
    });
  return { keys, keySource: 'pg_catalog (information_schema.table_constraints is empty for a SELECT-only user)' };
}

function kindOf(constraintType: string): 'p' | 'f' | 'u' | undefined {
  if (constraintType === 'PRIMARY KEY') return 'p';
  if (constraintType === 'FOREIGN KEY') return 'f';
  if (constraintType === 'UNIQUE') return 'u';
  return undefined;
}
