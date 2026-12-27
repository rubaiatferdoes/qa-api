// A tiny in-memory implementation of samples/openapi/orders.openapi.yaml.
// Used by the framework self-tests, and to try the whole QA flow without a real API:
//   node samples/mock-server.mjs            → http://localhost:4010/api, token "qa-sample-token"
// Dummy data only; nothing is persisted.
import http from 'node:http';
import { fileURLToPath } from 'node:url';

export const SAMPLE_TOKEN = 'qa-sample-token';

export function startSampleServer(port = 0) {
  const orders = new Map();
  let nextId = 1;

  const send = (res, status, body) => {
    res.writeHead(status, body === undefined ? {} : { 'Content-Type': 'application/json' });
    res.end(body === undefined ? undefined : JSON.stringify(body));
  };
  const fail = (res, status, message, field) => send(res, status, field ? { message, field } : { message });

  const validate = (b) => {
    if (typeof b !== 'object' || b === null) return ['body', 'body must be a JSON object'];
    if (typeof b.customerName !== 'string' || b.customerName.length < 1 || b.customerName.length > 50)
      return ['customerName', 'customerName must be 1-50 characters'];
    if (!Number.isInteger(b.quantity) || b.quantity < 1 || b.quantity > 99) return ['quantity', 'quantity must be 1-99'];
    if (b.note !== undefined && (typeof b.note !== 'string' || b.note.length > 200)) return ['note', 'note must be at most 200 characters'];
    return null;
  };

  const server = http.createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      if (url.pathname === '/api/health') return send(res, 200, { status: 'UP' });
      if (req.headers.authorization !== `Bearer ${SAMPLE_TOKEN}`) return send(res, 401);

      if (url.pathname === '/api/orders' && req.method === 'GET') {
        const limit = url.searchParams.get('limit');
        if (limit !== null && (!/^\d+$/.test(limit) || +limit < 1 || +limit > 100)) return fail(res, 400, 'limit must be 1-100', 'limit');
        const status = url.searchParams.get('status');
        const list = [...orders.values()].filter((o) => !status || o.status === status);
        return send(res, 200, list.slice(0, limit ? +limit : 100));
      }
      if (url.pathname === '/api/orders' && req.method === 'POST') {
        if (!(req.headers['content-type'] ?? '').includes('application/json')) return fail(res, 400, 'Content-Type must be application/json');
        let body;
        try {
          body = JSON.parse(raw);
        } catch {
          return fail(res, 400, 'malformed JSON');
        }
        const problem = validate(body);
        if (problem) return fail(res, 400, problem[1], problem[0]);
        const order = { id: nextId++, customerName: body.customerName, quantity: body.quantity, status: 'NEW' };
        if (body.note !== undefined) order.note = body.note;
        orders.set(order.id, order);
        return send(res, 201, order);
      }
      const m = /^\/api\/orders\/([^/]+)$/.exec(url.pathname);
      if (m) {
        const id = Number(m[1]);
        if (!Number.isInteger(id) || id < 1) return fail(res, 404, 'order not found');
        if (!orders.has(id)) return fail(res, 404, 'order not found');
        if (req.method === 'GET') return send(res, 200, orders.get(id));
        if (req.method === 'DELETE') {
          orders.delete(id);
          return send(res, 204);
        }
      }
      return fail(res, 404, 'no such route');
    });
  });

  return new Promise((resolve) => {
    server.listen(port, '127.0.0.1', () => {
      const address = server.address();
      resolve({
        url: `http://localhost:${address.port}/api`,
        close: () => new Promise((done) => server.close(() => done())),
      });
    });
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  startSampleServer(4010).then(({ url }) => process.stdout.write(`Sample Orders API on ${url} (token: ${SAMPLE_TOKEN})\n`));
}
