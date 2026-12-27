import { defineConfig } from '@playwright/test';
import { ENV } from './framework/config/env.js';

/**
 * Three projects, chosen by folder and filename suffix:
 *   framework — the framework's own self-tests (offline + a local sample mock). Never part of a QA run.
 *   api       — generated API tests:  api/tests/**\/*.api.spec.ts
 *   db        — generated DB checks:  db/tests/**\/*.db.spec.ts (read-only)
 * Reports go to ../reports/ so they sit with the other run outputs.
 */
export default defineConfig({
  testDir: '.',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  retries: process.env.CI ? 2 : 0,
  // Each worker logs in on its own; many parallel logins of one user can be refused (or lock the
  // account). QA_WORKERS sets how many run at once (default 1).
  workers: Number(process.env.QA_WORKERS) || 1,
  reporter: [
    ['list'],
    ['html', { outputFolder: '../reports/html', open: 'never' }],
    ['json', { outputFile: '../reports/results.json' }],
    ['junit', { outputFile: '../reports/junit.xml' }],
  ],
  outputDir: '../reports/artifacts',
  use: {
    ignoreHTTPSErrors: ENV.ignoreHttpsErrors,
    // CLAUDE.md §1: traces record request bodies and headers — the login password and the
    // bearer token — so they stay off. Failures are explained by the html/json reports instead.
    trace: 'off',
  },
  projects: [
    { name: 'framework', testMatch: 'framework-tests/**/*.spec.ts' },
    { name: 'api', testMatch: 'api/tests/**/*.api.spec.ts' },
    { name: 'db', testMatch: 'db/tests/**/*.db.spec.ts' },
  ],
});
