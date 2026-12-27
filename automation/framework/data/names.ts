import { ENV } from '../config/env.js';

/**
 * Unique, traceable names for everything a test creates:
 * `<prefix><tc>-<time base36>-w<worker>-<4 random>` — e.g. `qa-tc014-lz3k9a-w2-x7f1`.
 * Unique across parallel workers and `--repeat-each` copies; the prefix
 * (QA_DATA_PREFIX) is what cleanup and the DB checks look for.
 */
export function uniqueQaName(tcId: string, workerIndex: number, prefix: string = ENV.dataPrefix): string {
  const tc = tcId.toLowerCase().replace(/[^a-z0-9]/g, '');
  const time = Date.now().toString(36);
  const random = Math.random().toString(36).slice(2, 6);
  return `${prefix}${tc}-${time}-w${workerIndex}-${random}`;
}

/** A unique name padded to an exact total length — for boundary cases (a 51-char name). */
export function paddedQaName(uniquePart: string, totalLength: number): string {
  if (uniquePart.length >= totalLength) return uniquePart.slice(0, totalLength);
  return `${uniquePart}-${'x'.repeat(totalLength)}`.slice(0, totalLength);
}
