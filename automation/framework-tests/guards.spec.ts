import { expect, test } from '@playwright/test';
import { assertMethodAllowed, isAllowedUrl, mask } from '../framework/config/env.js';
import { paddedQaName, uniqueQaName } from '../framework/data/names.js';
import { fillPatterns } from '../framework/data/testData.js';
import { CleanupRegistry } from '../framework/fixtures/cleanup.js';
import { tcIdOf } from '../framework/fixtures/baseTest.js';

test.describe('framework: safety guards', () => {
  test('host guard allows only listed hosts (and .subdomain entries)', () => {
    expect(isAllowedUrl('https://api.test.example.com/v1/orders', ['api.test.example.com'])).toBe(true);
    expect(isAllowedUrl('https://evil.example.org/v1', ['api.test.example.com'])).toBe(false);
    expect(isAllowedUrl('https://a.b.test.example.com/x', ['.test.example.com'])).toBe(true);
    expect(isAllowedUrl('not a url', ['localhost'])).toBe(false);
    expect(isAllowedUrl('https://anything.example.com', [])).toBe(false);
  });

  test('production allows GET only', () => {
    expect(() => assertMethodAllowed('GET', true)).not.toThrow();
    expect(() => assertMethodAllowed('POST', true)).toThrow(/only GET/);
    expect(() => assertMethodAllowed('DELETE', false)).not.toThrow();
  });

  test('secrets are masked', () => {
    expect(mask('eyJhbGciOiJIUzI1NiJ9.payload.a1b2')).toBe('eyJ...a1b2');
    expect(mask('short')).toBe('***');
    expect(mask(undefined)).toBe('(empty)');
  });
});

test.describe('framework: test data', () => {
  test('names are unique, prefixed and traceable to the test case', () => {
    const a = uniqueQaName('TC-014', 2, 'qa-');
    const b = uniqueQaName('TC-014', 2, 'qa-');
    expect(a).toMatch(/^qa-tc014-[0-9a-z]+-w2-[0-9a-z]{1,4}$/);
    expect(a).not.toBe(b);
    expect(paddedQaName(a, 51)).toHaveLength(51);
    expect(tcIdOf('[TC-014] create order')).toBe('TC-014');
  });

  test('patterns fill at runtime and literal values pass through', () => {
    const ctx = { tcId: 'TC-007', workerIndex: 0 };
    expect(fillPatterns('{repeat:k:51}', ctx)).toBe('k'.repeat(51));
    const sized = String(fillPatterns('{qa-name:51}', ctx));
    expect(sized).toHaveLength(51);
    expect(sized.startsWith('qa-tc007-')).toBe(true);
    expect(String(fillPatterns('{qa-name}', ctx))).toContain('tc007');
    expect(fillPatterns('{faker:person.firstName}', ctx)).toBe(fillPatterns('{faker:person.firstName}', ctx));
    expect(fillPatterns({ quantity: 0, name: '{repeat:a:3}' }, ctx)).toEqual({ quantity: 0, name: 'aaa' });
  });

  test('cleanup runs last-created-first and reports failures', async () => {
    const order: string[] = [];
    const registry = new CleanupRegistry();
    registry.add('parent', async () => order.push('parent'));
    registry.add('child', async () => order.push('child'));
    registry.add('broken', async () => {
      throw new Error('already gone');
    });
    const failures = await registry.runAll();
    expect(order).toEqual(['child', 'parent']);
    expect(failures).toEqual(['broken: already gone']);
  });
});
