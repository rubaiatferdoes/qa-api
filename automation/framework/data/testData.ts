import fs from 'node:fs';
import path from 'node:path';
import { faker } from '@faker-js/faker';
import { PROJECT_ROOT } from '../config/env.js';
import { paddedQaName, uniqueQaName } from './names.js';

/** One record from `test-data/*.json` (written by /qa:test-data — never edited here). */
export interface DatRecord {
  readonly id: string;
  readonly endpoint?: string;
  readonly field: string;
  readonly value: unknown;
  readonly expected: string;
  readonly rule: string;
  readonly used_by: string[];
}

const DATA_FILES = ['valid-data.json', 'negative-data.json', 'security-data.json'];
let records: DatRecord[] | undefined;
let dataDir = path.join(PROJECT_ROOT, 'test-data');

/** Self-tests only: read records from another folder. */
export function useTestDataDir(dir: string): void {
  dataDir = dir;
  records = undefined;
}

function all(): DatRecord[] {
  if (records) return records;
  records = DATA_FILES.flatMap((name) => {
    const file = path.join(dataDir, name);
    return fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, 'utf-8')) as DatRecord[]) : [];
  });
  return records;
}

export interface FillContext {
  readonly tcId: string;
  readonly workerIndex: number;
}

function fakerSeedFor(ctx: FillContext): number {
  const digits = ctx.tcId.replace(/\D/g, '');
  return digits.length > 0 ? Number(digits) : 1;
}

function resolveFakerMethod(dotted: string): () => unknown {
  let node: unknown = faker;
  for (const segment of dotted.split('.')) {
    if (typeof node !== 'object' || node === null) throw new Error(`Unknown faker method: ${dotted}`);
    node = (node as Record<string, unknown>)[segment];
  }
  if (typeof node !== 'function') throw new Error(`Unknown faker method: ${dotted}`);
  return node as () => unknown;
}

/**
 * Fills the data factory's patterns at runtime:
 *   `{qa-name}`        → a unique prefixed name for this test and worker
 *   `{qa-name:51}`     → the same, padded/cut to exactly 51 characters (length boundaries)
 *   `{repeat:k:51}`    → "k" × 51 (boundary lengths)
 *   `{faker:<method>}` → Faker, seeded with the TC number (same value every run)
 * Anything else passes through unchanged.
 */
export function fillPatterns(value: unknown, ctx: FillContext): unknown {
  if (typeof value === 'string') {
    if (value === '{qa-name}') return uniqueQaName(ctx.tcId, ctx.workerIndex);
    const sized = /^\{qa-name:(\d+)\}$/.exec(value);
    if (sized) return paddedQaName(uniqueQaName(ctx.tcId, ctx.workerIndex), Number(sized[1]));
    const repeat = /^\{repeat:(.+):(\d+)\}$/.exec(value);
    if (repeat) return (repeat[1] ?? '').repeat(Number(repeat[2]));
    const fake = /^\{faker:([\w.]+)\}$/.exec(value);
    if (fake) {
      faker.seed(fakerSeedFor(ctx));
      return resolveFakerMethod(fake[1] ?? '').call(undefined);
    }
    return value;
  }
  if (Array.isArray(value)) return value.map((item) => fillPatterns(item, ctx));
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, fillPatterns(v, ctx)]));
  }
  return value;
}

/** One record by id — a typo fails the test instead of running with `undefined`. */
export function getData(datId: string): DatRecord {
  const found = all().find((r) => r.id === datId);
  if (!found) throw new Error(`No test-data record ${datId} (run /qa:test-data)`);
  return found;
}

/** Every record a test case uses, in file order. */
export function dataFor(tcId: string): DatRecord[] {
  return all().filter((r) => r.used_by.includes(tcId));
}

export interface TestData {
  text(datId: string): string;
  num(datId: string): number;
  value<T>(datId: string): T;
  record(datId: string): DatRecord;
}

/** The `dat` fixture: readers that fill patterns for the calling test. */
export function testDataFor(ctx: FillContext): TestData {
  const filled = (datId: string): unknown => fillPatterns(getData(datId).value, ctx);
  return {
    record: getData,
    value: <T>(datId: string): T => filled(datId) as T,
    text(datId: string): string {
      const v = filled(datId);
      if (typeof v === 'string') return v;
      if (typeof v === 'number') return String(v);
      throw new Error(`${datId} is not text (${JSON.stringify(v)}) — use dat.value<T>()`);
    },
    num(datId: string): number {
      const v = filled(datId);
      const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : Number.NaN;
      if (Number.isNaN(n)) throw new Error(`${datId} is not a number (${JSON.stringify(v)}) — use dat.value<T>()`);
      return n;
    },
  };
}
