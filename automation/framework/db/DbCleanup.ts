import crypto from 'node:crypto';
import { ENV } from '../config/env.js';
import { DbClient } from './DbClient.js';
import type { Catalog } from './catalog.js';

/** One table/column with rows starting with the data prefix. */
export interface CleanupItem {
  readonly table: string;
  readonly column: string;
  readonly rows: number;
}

export interface CleanupPlan {
  readonly prefix: string;
  readonly items: CleanupItem[];
  /** Deterministic id of this exact plan — the approval names it. */
  readonly planId: string;
}

const TEXT_TYPES = new Set(['character varying', 'character', 'text', 'varchar', 'char', 'tinytext', 'mediumtext', 'longtext']);

function likePattern(prefix: string): string {
  return `${prefix.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

/**
 * The ONE destructive database operation (CLAUDE.md §6): delete rows whose
 * text column starts with QA_DATA_PREFIX. Guarded four ways —
 *   1. only when DB_CLEANUP_APPROVED=true, with the separate DB_CLEANUP_USER;
 *   2. `plan()` (a dry run, SELECT only) lists every table/column/count first;
 *   3. `execute()` needs the plan's id, which a person approved after seeing it;
 *   4. tables and columns come only from the live catalog; values are bound.
 * API cleanup is always the first choice; this is for leftovers.
 */
export class DbCleanup extends DbClient {
  static createIfApproved(): DbCleanup {
    if (!ENV.dbEnabled) throw new Error('DB_ACCESS is not readonly — no database configured');
    if (!ENV.db.cleanupApproved) throw new Error('DB_CLEANUP_APPROVED is not true — destructive cleanup is disabled');
    if (!ENV.db.cleanupUser || !ENV.db.cleanupPassword) {
      throw new Error('DB_CLEANUP_USER / DB_CLEANUP_PASSWORD are empty — cleanup needs its own user');
    }
    return new DbCleanup(ENV.db.type, { user: ENV.db.cleanupUser, password: ENV.db.cleanupPassword });
  }

  /** A read-only dry run for planning — works with the normal read-only user. */
  static forDryRun(): DbClient {
    const client = DbClient.createIfConfigured();
    if (!client) throw new Error('DB_ACCESS is not readonly — no database configured');
    return client;
  }

  static async plan(reader: DbClient, catalog: Catalog, prefix: string = ENV.dataPrefix): Promise<CleanupPlan> {
    if (prefix.length < 3 || !/[-_.]$/.test(prefix)) {
      throw new Error(`QA_DATA_PREFIX "${prefix}" is too broad for cleanup (needs ≥3 characters ending in - _ or .)`);
    }
    const items: CleanupItem[] = [];
    for (const table of catalog.tables) {
      for (const column of catalog.columnsOf(table).filter((c) => TEXT_TYPES.has(c.dataType)).map((c) => c.column)) {
        const row = await reader.one({
          name: `cleanup.plan.${table}.${column}`,
          sql: `SELECT COUNT(*) AS n FROM "${table}" WHERE "${column}" LIKE $1 ESCAPE '\\'`,
          params: [likePattern(prefix)],
        });
        const rows = Number(row?.n ?? 0);
        if (rows > 0) items.push({ table, column, rows });
      }
    }
    // children before parents, so foreign keys never block a delete
    const order = (t: string): number => (catalog.childrenOf(t).some((k) => items.some((i) => i.table === k.table)) ? 1 : 0);
    items.sort((a, b) => order(a.table) - order(b.table) || a.table.localeCompare(b.table));
    const planId = crypto.createHash('sha256').update(JSON.stringify({ prefix, items })).digest('hex').slice(0, 12);
    return { prefix, items, planId };
  }

  /** Deletes exactly the approved plan. A different plan id (the data changed) is refused. */
  async execute(catalog: Catalog, approvedPlanId: string): Promise<CleanupItem[]> {
    const current = await DbCleanup.plan(this, catalog);
    if (current.planId !== approvedPlanId) {
      throw new Error(`The data changed since the approved dry run (plan ${approvedPlanId} → ${current.planId}) — run the dry run again`);
    }
    const done: CleanupItem[] = [];
    for (const item of current.items) {
      if (!catalog.columnsOf(item.table).some((c) => c.column === item.column)) continue;
      await this.rawExecute(`DELETE FROM "${item.table}" WHERE "${item.column}" LIKE $1 ESCAPE '\\'`, [likePattern(current.prefix)]);
      done.push(item);
    }
    return done;
  }
}
