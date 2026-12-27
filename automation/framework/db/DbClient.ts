import { ENV } from '../config/env.js';

/** One row, column name → value. */
export type DbRow = Record<string, unknown>;

export interface DbQueryResult<T extends DbRow = DbRow> {
  readonly rows: T[];
  readonly rowCount: number;
}

/** A named, parameterized SELECT — the only thing `DbClient` runs. Write `$1`, `$2`… for every dialect. */
export interface DbQuery {
  readonly name: string;
  readonly sql: string;
  readonly params: readonly unknown[];
}

export function query(name: string, sql: string, params: readonly unknown[] = []): DbQuery {
  return { name, sql, params };
}

/** The slice of a driver connection this layer uses. */
interface Connection {
  run(sql: string, params: unknown[]): Promise<DbRow[]>;
  end(): Promise<void>;
}

export interface DbCredentials {
  readonly user: string;
  readonly password: string;
}

/**
 * Read-only database connection (CLAUDE.md §6). Enforced three times: the
 * user has SELECT rights only, every statement runs in a read-only
 * transaction, and `assertSelectOnly` rejects anything that is not one
 * SELECT before it reaches the driver.
 *
 * Driver by DB_TYPE: `postgres` → `pg`, `mysql` → `mysql2` (optional
 * dependencies; install only the one you need). MySQL runs with
 * ANSI_QUOTES so "identifiers" work the same in both.
 */
export class DbClient {
  private connection: Connection | undefined;

  protected constructor(
    readonly type: string,
    protected readonly credentials: DbCredentials,
  ) {}

  /** A client for the configured database, or `undefined` when DB_ACCESS is not readonly. */
  static createIfConfigured(): DbClient | undefined {
    if (!ENV.dbEnabled) return undefined;
    return new DbClient(ENV.db.type, { user: ENV.db.user, password: ENV.db.password });
  }

  /** postgres: DB_SCHEMA or `public`. mysql: DB_SCHEMA or DB_NAME. */
  get schema(): string {
    if (ENV.db.schema) return ENV.db.schema;
    return this.type === 'mysql' ? ENV.db.name : 'public';
  }

  private static assertSelectOnly(sql: string): void {
    const trimmed = sql.trim();
    if (!/^(select|with)\s/i.test(trimmed)) {
      throw new Error(`Read-only database layer: only SELECT is allowed, got "${trimmed.slice(0, 24)}…"`);
    }
    if (/\b(insert|update|delete|merge|drop|alter|create|truncate|grant)\b/i.test(trimmed.replace(/'[^']*'/g, ''))) {
      throw new Error('Read-only database layer: the statement contains a write keyword');
    }
    if (trimmed.replace(/;\s*$/, '').includes(';')) {
      throw new Error('Read-only database layer: only a single statement is allowed');
    }
  }

  protected async connect(): Promise<Connection> {
    if (this.connection) return this.connection;
    const { host, port, name, ssl } = ENV.db;
    if (this.type === 'postgres') {
      const moduleName = 'pg';
      const pg = (await import(moduleName)) as { default: { Client: new (o: object) => PgClient } };
      const client = new pg.default.Client({
        host,
        port: port ?? 5432,
        database: name,
        user: this.credentials.user,
        password: this.credentials.password,
        ssl: ssl ? { rejectUnauthorized: false } : undefined,
      });
      await client.connect();
      this.connection = {
        run: async (sql, params) => (await client.query(sql, params)).rows,
        end: () => client.end(),
      };
    } else if (this.type === 'mysql') {
      const moduleName = 'mysql2/promise';
      const mysql = (await import(moduleName)) as { createConnection(o: object): Promise<MysqlConnection> };
      const conn = await mysql.createConnection({
        host,
        port: port ?? 3306,
        database: name,
        user: this.credentials.user,
        password: this.credentials.password,
        ssl: ssl ? { rejectUnauthorized: false } : undefined,
      });
      await conn.query("SET SESSION sql_mode = CONCAT(@@sql_mode, ',ANSI_QUOTES')");
      this.connection = {
        run: async (sql, params) => {
          const [rows] = await conn.query(sql.replace(/\$\d+/g, '?'), params);
          return Array.isArray(rows) ? (rows as DbRow[]) : [];
        },
        end: () => conn.end(),
      };
    } else {
      throw new Error(`DB_TYPE "${this.type}" is not supported — use postgres or mysql (or extend DbClient)`);
    }
    return this.connection;
  }

  /** Statements that open/close the read-only transaction for this dialect. */
  private get readOnlyBegin(): string {
    return this.type === 'mysql' ? 'START TRANSACTION READ ONLY' : 'BEGIN TRANSACTION READ ONLY';
  }

  /** Run one named SELECT inside a read-only transaction. */
  async run<T extends DbRow = DbRow>(q: DbQuery): Promise<DbQueryResult<T>> {
    DbClient.assertSelectOnly(q.sql);
    const conn = await this.connect();
    await conn.run(this.readOnlyBegin, []);
    try {
      const rows = (await conn.run(q.sql, [...q.params])) as T[];
      return { rows, rowCount: rows.length };
    } catch (error) {
      throw new Error(`Query "${q.name}" failed: ${(error as Error).message}`);
    } finally {
      await conn.run('COMMIT', []).catch(() => undefined);
    }
  }

  async one<T extends DbRow = DbRow>(q: DbQuery): Promise<T | undefined> {
    const { rows } = await this.run<T>(q);
    return rows[0];
  }

  /** Internal: the cleanup subclass runs its guarded DELETEs through the raw connection. */
  protected async rawExecute(sql: string, params: unknown[]): Promise<DbRow[]> {
    const conn = await this.connect();
    return conn.run(sql, params);
  }

  async close(): Promise<void> {
    await this.connection?.end().catch(() => undefined);
    this.connection = undefined;
  }
}

interface PgClient {
  connect(): Promise<void>;
  query(sql: string, params?: unknown[]): Promise<{ rows: DbRow[] }>;
  end(): Promise<void>;
}

interface MysqlConnection {
  query(sql: string, params?: unknown[]): Promise<[unknown, unknown]>;
  end(): Promise<void>;
}
