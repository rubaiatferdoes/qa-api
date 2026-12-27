import { dataFor, expectContract, expectNot5xx } from '../../../framework/index.js';
import type { HttpMethod } from '../../../framework/index.js';
import { expect, test } from '../../fixtures.js';
import type { Order } from '../../types.js';

/** The documented status at the start of a test-data record's `expected` ("400 — below minimum" → 400). */
const statusOf = (expected: string): number => Number(expected.slice(0, 3));

test('[TC-001] list orders with a valid token', { tag: ['@EP-001', '@SC-001', '@P1', '@positive', '@orders'] }, async ({ orders }) => {
  const res = await orders.listOrders();
  expect(res.status).toBe(200);
  expectContract(res, 'EP-001');
});

for (const row of dataFor('TC-002')) {
  test(`[TC-002] ${row.id} limit ${String(row.value)}`, { tag: ['@EP-001', '@SC-002', '@P2', '@boundary', '@orders'] }, async ({ orders }) => {
    const res = await orders.listOrders({ limit: row.value as number });
    expect(res.status, row.expected).toBe(statusOf(row.expected));
    expectContract(res, 'EP-001');
  });
}

const badHeaders: Array<[string, string | null]> = [['no header', null], ['empty token', 'Bearer '], ['malformed token', 'Bearer not.a.token']];
const operations: Array<[string, HttpMethod, string]> = [
  ['EP-001', 'GET', '/orders'],
  ['EP-002', 'POST', '/orders'],
  ['EP-003', 'GET', '/orders/1'],
  ['EP-004', 'DELETE', '/orders/1'],
];
for (const [label, header] of badHeaders) {
  test(`[TC-003] ${label} is refused on every orders operation`,
    { tag: ['@EP-001', '@EP-002', '@EP-003', '@EP-004', '@SC-003', '@SC-008', '@SC-012', '@SC-015', '@P1', '@authentication', '@orders'] },
    async ({ api }) => {
      for (const [ep, method, path] of operations) {
        const res = await api.call(method, path, { authorizationHeader: header, body: method === 'POST' ? { customerName: 'qa-auth', quantity: 1 } : undefined });
        expect(res.status, `${ep} ${method} ${path}`).toBe(401);
        expectContract(res, ep);
      }
    });
}

test('[TC-004] create an order and read it back', { tag: ['@EP-002', '@EP-003', '@SC-004', '@SC-009', '@P0', '@positive', '@orders', '@smoke'] },
  async ({ orders, qaName }) => {
    const created = await orders.createOrder({ customerName: qaName, quantity: 2 });
    expect(created.status).toBe(201);
    expectContract(created, 'EP-002');
    expect(created.body).toMatchObject({ customerName: qaName, quantity: 2, status: 'NEW' });

    const fetched = await orders.getOrder(created.body.id);
    expect(fetched.status).toBe(200);
    expectContract(fetched, 'EP-003');
    expect(fetched.body).toMatchObject({ id: created.body.id, customerName: qaName, quantity: 2 });
  });

for (const row of dataFor('TC-005')) {
  test(`[TC-005] ${row.id} ${row.expected}`, { tag: ['@EP-002', '@SC-005', '@P2', '@negative', '@orders'] }, async ({ orders, dat }) => {
    const res = await orders.createOrder(dat.value(row.id));
    expectNot5xx(res);
    expect(res.status, row.expected).toBe(400);
    expectContract(res, 'EP-002');
  });
}

for (const row of dataFor('TC-006')) {
  test(`[TC-006] ${row.id} ${row.expected}`, { tag: ['@EP-002', '@SC-006', '@SC-007', '@P2', '@boundary', '@orders'] }, async ({ orders, dat }) => {
    const res = await orders.createOrder(dat.value(row.id));
    expect(res.status, row.expected).toBe(statusOf(row.expected));
    expectContract(res, 'EP-002');
  });
}

test('[TC-007] get an existing order', { tag: ['@EP-002', '@EP-003', '@SC-010', '@P1', '@positive', '@orders'] }, async ({ orders, qaName }) => {
  const created = await orders.createOrder({ customerName: qaName, quantity: 3 });
  const res = await orders.getOrder(created.body.id);
  expect(res.status).toBe(200);
  expectContract(res, 'EP-003');
  expect(res.body).toMatchObject({ id: created.body.id, quantity: 3 });
});

test('[TC-008] get or delete an order that does not exist', { tag: ['@EP-003', '@EP-004', '@SC-011', '@SC-014', '@P2', '@not-found', '@orders'] },
  async ({ orders }) => {
    const got = await orders.getOrder(999_999_999);
    expect(got.status).toBe(404);
    expectContract(got, 'EP-003');
    const deleted = await orders.deleteOrder(999_999_999);
    expect(deleted.status).toBe(404);
    expectContract(deleted, 'EP-004');
  });

test('[TC-009] delete an order, then it is gone', { tag: ['@EP-002', '@EP-003', '@EP-004', '@SC-013', '@P1', '@positive', '@orders'] },
  async ({ orders, qaName }) => {
    const created = await orders.createOrder({ customerName: qaName, quantity: 1 });
    const deleted = await orders.deleteOrder(created.body.id);
    expect(deleted.status).toBe(204);
    expectContract(deleted, 'EP-004');
    expect((await orders.getOrder(created.body.id)).status).toBe(404);
  });

test('[TC-010] user B cannot read user A\'s order', { tag: ['@EP-002', '@EP-003', '@SC-016', '@P1', '@authorization', '@orders'] },
  async ({ orders, tokenB, qaName }) => {
    const created = await orders.createOrder({ customerName: qaName, quantity: 1 });
    const res = await orders.withToken(tokenB).getOrder((created.body as Order).id);
    expect(res.status, 'ASSUMPTION — verify (Q-001): another user\'s order answers 404').toBe(404);
    expect(res.rawText).not.toContain(qaName);
  });
