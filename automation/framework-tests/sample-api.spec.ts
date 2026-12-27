import path from 'node:path';
import { expect, test } from '@playwright/test';
import type { APIRequestContext } from '@playwright/test';
import { SAMPLE_TOKEN, startSampleServer } from '../../samples/mock-server.mjs';
import { expectContract, expectNot5xx } from '../framework/assertions/contract.js';
import { ApiClient } from '../framework/clients/ApiClient.js';
import { ENV, PROJECT_ROOT } from '../framework/config/env.js';
import { CleanupRegistry } from '../framework/fixtures/cleanup.js';
import { OpenApiContract } from '../framework/validators/openapi.js';

/**
 * End to end through the real framework code — BaseClient, auth header,
 * host guard, contract checks, cleanup — against the local sample mock.
 * Proves the framework works without any application or .env.
 */
const contract = OpenApiContract.load(path.join(PROJECT_ROOT, 'samples', 'api'));
let server: { url: string; close: () => Promise<void> };

test.describe.configure({ mode: 'serial' });
test.beforeAll(async () => {
  server = await startSampleServer(0);
});
test.afterAll(async () => {
  await server.close();
});

test.describe('framework: sample API end to end', () => {
  test.skip(ENV.auth.header.toLowerCase() !== 'authorization', 'self-test expects the default Authorization header');

  const client = (request: APIRequestContext, cleanup?: CleanupRegistry) =>
    new ApiClient(request, server.url, { token: SAMPLE_TOKEN, cleanup, allowedHostsForSelfTest: ['localhost'] });

  test('no token → 401, documented', async ({ request }) => {
    const res = await client(request).call('GET', '/orders', { authorizationHeader: null });
    expect(res.status).toBe(401);
    expectContract(res, 'EP-001', { contract });
  });

  test('create → 201 matches the contract, get → 200, delete → 204, then 404', async ({ request }) => {
    const cleanup = new CleanupRegistry();
    const api = client(request, cleanup);
    const created = await api.call<{ id: number }>('POST', '/orders', { body: { customerName: 'qa-selftest', quantity: 2 } });
    expect(created.status).toBe(201);
    expectContract(created, 'EP-002', { contract });
    const id = created.body.id;
    cleanup.add(`order ${id}`, () => api.call('DELETE', '/orders/{id}', { pathParams: { id } }));

    const fetched = await api.call('GET', '/orders/{id}', { pathParams: { id } });
    expect(fetched.status).toBe(200);
    expectContract(fetched, 'EP-003', { contract });

    const deleted = await api.call('DELETE', '/orders/{id}', { pathParams: { id } });
    expect(deleted.status).toBe(204);
    const gone = await api.call('GET', '/orders/{id}', { pathParams: { id } });
    expect(gone.status).toBe(404);
    expectContract(gone, 'EP-003', { contract });
    expect(await cleanup.runAll()).toEqual([]); // the delete in teardown answers 404 — not an error
  });

  test('boundary: quantity 100 (max 99 + 1) → 400 with the documented error body', async ({ request }) => {
    const res = await client(request).call('POST', '/orders', { body: { customerName: 'qa-selftest', quantity: 100 } });
    expectNot5xx(res);
    expect(res.status).toBe(400);
    expectContract(res, 'EP-002', { contract });
  });

  test('a host outside the allowed list is refused before any request', async ({ request }) => {
    const outside = new ApiClient(request, 'https://example.com/api', { allowedHostsForSelfTest: ['localhost'] });
    await expect(outside.call('GET', '/orders')).rejects.toThrow(/not in QA_ALLOWED_HOSTS/);
  });

  test('an undocumented status fails the contract check', async ({ request }) => {
    const res = await client(request).call('GET', '/orders', { query: { limit: 0 } });
    expect(res.status).toBe(400);
    expect(() => expectContract({ ...res, status: 418 }, 'EP-001', { contract })).toThrow(/not documented/);
  });
});
