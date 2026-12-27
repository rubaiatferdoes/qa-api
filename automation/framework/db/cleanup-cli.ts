import { ENV } from '../config/env.js';
import { readCatalog } from './catalog.js';
import { DbCleanup } from './DbCleanup.js';

/**
 * npm run db:cleanup:dry-run           → list every table/column/count starting with QA_DATA_PREFIX, and the plan id
 * npm run db:cleanup -- --confirm <id> → delete exactly that plan (DB_CLEANUP_APPROVED=true, DB_CLEANUP_USER)
 * The plan id is what a person approves; record it in docs/approvals.md.
 */
async function main(): Promise<number> {
  const dryRun = process.argv.includes('--dry-run');
  const confirmAt = process.argv.indexOf('--confirm');
  const reader = DbCleanup.forDryRun();
  try {
    const { catalog } = await readCatalog(reader);
    const plan = await DbCleanup.plan(reader, catalog);
    process.stdout.write(`Rows starting with "${plan.prefix}" in ${catalog.schema}:\n`);
    for (const i of plan.items) process.stdout.write(`  ${i.table}.${i.column}: ${i.rows}\n`);
    if (plan.items.length === 0) process.stdout.write('  none\n');
    process.stdout.write(`Plan id: ${plan.planId}\n`);
    if (dryRun || plan.items.length === 0) return 0;
    const approved = confirmAt > 0 ? process.argv[confirmAt + 1] : undefined;
    if (!approved) {
      process.stderr.write('Refused: pass --confirm <plan id> after a person approved this dry run.\n');
      return 2;
    }
    if (!ENV.db.cleanupApproved) {
      process.stderr.write('Refused: DB_CLEANUP_APPROVED is not true.\n');
      return 2;
    }
    const cleaner = DbCleanup.createIfApproved();
    try {
      const done = await cleaner.execute(catalog, approved);
      process.stdout.write(`Deleted from: ${done.map((d) => `${d.table}.${d.column}`).join(', ') || 'nothing'}\n`);
    } finally {
      await cleaner.close();
    }
    return 0;
  } finally {
    await reader.close();
  }
}

main().then(
  (code) => process.exit(code),
  (error: Error) => {
    process.stderr.write(`${error.message}\n`);
    process.exit(1);
  },
);
