import { test as base } from '../framework/index.js';
import { UserClient } from './clients/UserClient.js';

/** Adds the API clients to `test`, bound to user A's token. No `db` steps yet (no automation/db/DbVerifier.ts). */
export const test = base.extend<{ userClient: UserClient }>({
  userClient: async ({ request, token }, use) => use(new UserClient(request, token)),
});

export { expect } from '../framework/index.js';
