/**
 * The reusable framework, one import away:
 *   import { test as base, expect, expectContract, BaseClient } from '../../framework/index.js';
 * Generated code (automation/api, automation/db) imports from here; it never edits these files.
 */
export { test, expect, tcIdOf } from './fixtures/baseTest.js';
export type { QaFixtures, QaWorkerFixtures } from './fixtures/baseTest.js';
export { CleanupRegistry } from './fixtures/cleanup.js';
export { BaseClient } from './clients/BaseClient.js';
export type { AuthOverride, ClientOptions, HttpMethod, RequestOptions } from './clients/BaseClient.js';
export { ApiClient } from './clients/ApiClient.js';
export { expectContract, expectNot5xx } from './assertions/contract.js';
export { OpenApiContract } from './validators/openapi.js';
export { validateAgainstSchema } from './validators/schemaValidator.js';
export { ENV, apiUrlFor, mask, scrubSecrets, userConfigured } from './config/env.js';
export { getApiToken } from './auth/apiAuth.js';
export { uniqueQaName, paddedQaName } from './data/names.js';
export { dataFor, getData, testDataFor } from './data/testData.js';
export type { DatRecord, TestData } from './data/testData.js';
export { DbClient, query } from './db/DbClient.js';
export type { DbQuery, DbRow } from './db/DbClient.js';
export { DbSteps } from './db/DbSteps.js';
export { readCatalog } from './db/catalog.js';
export { locateTracer, readRowByPk, childRowsOf, diffRow } from './db/tracer.js';
export type { ApiResponse } from './types/api.js';
