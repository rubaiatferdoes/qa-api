import { test as base } from '@playwright/test';
import { getApiToken } from '../auth/apiAuth.js';
import { ApiClient } from '../clients/ApiClient.js';
import { ENV, assertConfigured, userConfigured } from '../config/env.js';
import { uniqueQaName } from '../data/names.js';
import { testDataFor } from '../data/testData.js';
import type { TestData } from '../data/testData.js';
import { DbClient } from '../db/DbClient.js';
import { OpenApiContract } from '../validators/openapi.js';
import { CleanupRegistry } from './cleanup.js';

/** `[TC-014] …` → `TC-014`; a title without one gets `TC-000` (the reviewer flags it). */
export function tcIdOf(title: string): string {
  return /\[(TC-\d+)\]/.exec(title)?.[1] ?? 'TC-000';
}

export interface QaFixtures {
  /** User A's token (undefined when QA_AUTH_TYPE=none). */
  token: string | undefined;
  /** User B's token — the test SKIPS when no second user is configured. */
  tokenB: string | undefined;
  /** Generic client with user A's token; resource clients live in automation/api/clients/. */
  api: ApiClient;
  /** Register teardown steps; they run last-first after the test, even on failure. */
  cleanup: CleanupRegistry;
  /** A unique, prefixed name for this test and worker. */
  qaName: string;
  /** Test data readers for this test (`dat.text('DAT-004')`). */
  dat: TestData;
}

export interface QaWorkerFixtures {
  /** The documented contract (docs/api/ snapshot). */
  contract: OpenApiContract;
  /** Read-only DB connection, or undefined when DB_ACCESS=none. */
  dbClient: DbClient | undefined;
}

/**
 * The framework's fixtures. Generated tests import `test` from
 * `automation/api/fixtures.ts`, which extends this one with the project's
 * resource clients and its `db` steps — never from here directly.
 */
export const test = base.extend<QaFixtures, QaWorkerFixtures>({
  contract: [
    async ({}, use) => {
      await use(OpenApiContract.load());
    },
    { scope: 'worker' },
  ],

  dbClient: [
    async ({}, use) => {
      const db = DbClient.createIfConfigured();
      await use(db);
      await db?.close();
    },
    { scope: 'worker' },
  ],

  token: async ({ request }, use) => {
    assertConfigured();
    await use(await getApiToken(request, 'A'));
  },

  tokenB: async ({ request }, use) => {
    assertConfigured();
    if (ENV.auth.type !== 'login' || !userConfigured('B')) {
      base.skip(true, 'Needs a second user: QA_AUTH_TYPE=login with QA_TENANT_B_USER / _PASSWORD set');
    }
    await use(await getApiToken(request, 'B'));
  },

  cleanup: async ({}, use, testInfo) => {
    const registry = new CleanupRegistry();
    await use(registry);
    const failures = await registry.runAll();
    if (failures.length > 0) {
      testInfo.annotations.push({ type: 'cleanup-failed', description: failures.join(' | ') });
      console.warn(`[${testInfo.title}] cleanup left data behind: ${failures.join(' | ')}`);
    }
  },

  api: async ({ request, token, cleanup }, use) => {
    await use(new ApiClient(request, ENV.apiUrl, { token, cleanup }));
  },

  qaName: async ({}, use, testInfo) => {
    await use(uniqueQaName(tcIdOf(testInfo.title), testInfo.workerIndex));
  },

  dat: async ({}, use, testInfo) => {
    await use(testDataFor({ tcId: tcIdOf(testInfo.title), workerIndex: testInfo.workerIndex }));
  },
});

export { expect } from '@playwright/test';
