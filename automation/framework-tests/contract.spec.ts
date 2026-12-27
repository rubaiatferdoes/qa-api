import path from 'node:path';
import { expect, test } from '@playwright/test';
import { PROJECT_ROOT } from '../framework/config/env.js';
import { OpenApiContract } from '../framework/validators/openapi.js';
import { validateAgainstSchema } from '../framework/validators/schemaValidator.js';

const contract = OpenApiContract.load(path.join(PROJECT_ROOT, 'samples', 'api'));

test.describe('framework: OpenAPI contract lookup (sample API)', () => {
  test('documented statuses come from the Swagger', () => {
    expect(contract.endpoint('EP-002')).toMatchObject({ method: 'POST', path: '/orders' });
    expect(contract.documentedStatuses('EP-002')).toEqual(['201', '400', '401']);
    expect(contract.isDocumented('EP-002', 201)).toBe(true);
    expect(contract.isDocumented('EP-002', 500)).toBe(false);
    expect(() => contract.endpoint('EP-999')).toThrow(/not in the endpoint inventory/);
  });

  test('response schema is self-contained (allOf + $ref resolved)', () => {
    const spec = contract.responseSpec('EP-002', 201);
    expect(spec?.contentType).toBe('application/json');
    const good = { id: 1, customerName: 'qa-x', quantity: 2, status: 'NEW' };
    expect(validateAgainstSchema('Order', spec?.schema ?? {}, good).valid).toBe(true);
    const bad = validateAgainstSchema('Order', spec?.schema ?? {}, { id: 'one', customerName: 'qa-x', quantity: 2, status: 'LOST' });
    expect(bad.valid).toBe(false);
    expect(bad.errors.join(' ')).toMatch(/must be integer|must be equal to one of the allowed values/);
  });

  test('request schema carries the documented limits', () => {
    const schema = contract.requestSchema('EP-002') as { properties: Record<string, { maxLength?: number; maximum?: number }> };
    expect(schema.properties.customerName?.maxLength).toBe(50);
    expect(schema.properties.quantity?.maximum).toBe(99);
  });
});
