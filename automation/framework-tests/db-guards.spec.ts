import { expect, test } from '@playwright/test';
import { DbClient, query } from '../framework/db/DbClient.js';
import { DbCleanup } from '../framework/db/DbCleanup.js';
import { DbSteps } from '../framework/db/DbSteps.js';
import type { Catalog } from '../framework/db/catalog.js';

/** A client that never connects: the read-only guard runs before any connection. */
class OfflineDb extends DbClient {
  constructor() {
    super('postgres', { user: '', password: '' });
  }
}

test.describe('framework: database guards (no database needed)', () => {
  test('only a single SELECT gets past the read-only guard', async () => {
    const db = new OfflineDb();
    await expect(db.run(query('w', 'DELETE FROM orders'))).rejects.toThrow(/only SELECT/);
    await expect(db.run(query('w', 'UPDATE orders SET x = 1'))).rejects.toThrow(/only SELECT/);
    await expect(db.run(query('w', 'SELECT 1; DROP TABLE orders'))).rejects.toThrow(/write keyword|single statement/);
    await expect(db.run(query('w', 'WITH x AS (DELETE FROM orders RETURNING *) SELECT * FROM x'))).rejects.toThrow(/write keyword/);
  });

  test('cleanup refuses a prefix that is too broad', async () => {
    const empty = {} as Catalog;
    await expect(DbCleanup.plan(new OfflineDb(), empty, 'q')).rejects.toThrow(/too broad/);
    await expect(DbCleanup.plan(new OfflineDb(), empty, 'qa')).rejects.toThrow(/too broad/);
  });

  test('a DB step without a database is skipped and annotated, the test goes on', async ({}, testInfo) => {
    const steps = new DbSteps<object>(undefined, testInfo);
    let ran = false;
    await steps.check('row saved', async () => {
      ran = true;
    });
    expect(ran).toBe(false);
    expect(testInfo.annotations.some((a) => a.description?.includes('DB check skipped'))).toBe(true);
  });
});
