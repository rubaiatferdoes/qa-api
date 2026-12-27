import { test } from '@playwright/test';
import type { TestInfo } from '@playwright/test';

/**
 * How a DB check joins an API test: `await db.check('order row saved', async (verify) => { … })`.
 * With no database access the step — and only that step — is skipped and
 * annotated, so the API half of the test still runs. `V` is the project's
 * generated `DbVerifier` (automation/db/DbVerifier.ts).
 */
export class DbSteps<V> {
  constructor(
    private readonly verifier: V | undefined,
    private readonly testInfo: TestInfo,
  ) {}

  get enabled(): boolean {
    return this.verifier !== undefined;
  }

  async check(label: string, assertions: (verify: V) => Promise<void>): Promise<void> {
    const verifier = this.verifier;
    if (verifier === undefined) {
      this.testInfo.annotations.push({ type: 'skip', description: `DB check skipped (DB_ACCESS=none): ${label}` });
      return;
    }
    await test.step(`DB: ${label}`, async () => {
      await assertions(verifier);
    });
  }
}
