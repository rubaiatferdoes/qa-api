import { ENV } from '../config/env.js';
import { DbClient, query } from './DbClient.js';

/**
 * npm run db:ping — connect with the read-only user, run one SELECT, and
 * look for write grants. A read-only user that can write is a Sev-1
 * environment risk: stop and report it (CLAUDE.md §6).
 */
async function main(): Promise<number> {
  const db = DbClient.createIfConfigured();
  if (!db) {
    process.stdout.write(`DB_ACCESS=${ENV.db.access} — no database configured\n`);
    return ENV.db.access === 'none' ? 0 : 1;
  }
  try {
    await db.run(query('ping', 'SELECT 1 AS ok'));
    const grants =
      db.type === 'postgres'
        ? query(
            'ping.writeGrants',
            `SELECT COUNT(*) AS n FROM information_schema.table_privileges
              WHERE grantee = current_user AND table_schema = $1 AND privilege_type IN ('INSERT','UPDATE','DELETE','TRUNCATE')`,
            [db.schema],
          )
        : query(
            'ping.writeGrants',
            `SELECT COUNT(*) AS n FROM information_schema.schema_privileges
              WHERE table_schema = $1 AND privilege_type IN ('INSERT','UPDATE','DELETE')
                AND grantee LIKE CONCAT('%''', SUBSTRING_INDEX(CURRENT_USER(), '@', 1), '''%')`,
            [db.schema],
          );
    const writable = Number((await db.one(grants))?.n ?? 0);
    if (writable > 0) {
      process.stdout.write(`connected (${db.type}, schema ${db.schema}) — WARNING: the read-only user has ${writable} write grant(s): Sev-1 environment risk\n`);
      return 3;
    }
    process.stdout.write(`connected (${db.type}, schema ${db.schema}), read-only user has no write grants\n`);
    return 0;
  } finally {
    await db.close();
  }
}

main().then(
  (code) => process.exit(code),
  (error: Error) => {
    process.stderr.write(`database unreachable: ${error.message}\n`);
    process.exit(1);
  },
);
