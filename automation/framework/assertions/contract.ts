import { expect } from '@playwright/test';
import type { ApiResponse } from '../types/api.js';
import { OpenApiContract } from '../validators/openapi.js';
import { validateAgainstSchema } from '../validators/schemaValidator.js';

/**
 * Test-layer helpers for the contract half of an assertion. The case's own
 * expected status/body stays in the test; these add the checks every
 * response gets: never a 5xx, status documented, content type and body
 * schema as the Swagger says (api-contract-check skill).
 */

/** Never a 5xx — on every response, including negative tests. */
export function expectNot5xx(response: ApiResponse<unknown>): void {
  expect(response.status, `a 5xx is always a bug (got ${response.status}: ${response.rawText.slice(0, 200)})`).toBeLessThan(500);
}

export interface ContractOptions {
  /** Another contract (the self-tests load the sample one). */
  readonly contract?: OpenApiContract;
  /** Skip the schema check — only when the test case says the body is undocumented (cite the Q-). */
  readonly skipSchema?: boolean;
}

/** The response matches what the Swagger documents for this operation and status. */
export function expectContract(response: ApiResponse<unknown>, epId: string, options: ContractOptions = {}): void {
  const contract = options.contract ?? OpenApiContract.load();
  expectNot5xx(response);
  expect(
    contract.isDocumented(epId, response.status),
    `${epId}: status ${response.status} is not documented (documented: ${contract.documentedStatuses(epId).join(' ')})`,
  ).toBe(true);
  const spec = contract.responseSpec(epId, response.status);
  if (!spec || response.rawText.length === 0) return;
  if (spec.contentType) {
    expect(response.headers['content-type'] ?? '', `${epId}: Content-Type`).toContain(spec.contentType.split(';')[0]);
  }
  if (spec.schema && !options.skipSchema) {
    const { errors } = validateAgainstSchema(epId, spec.schema, response.body);
    expect(errors, `${epId}: body does not match the documented ${response.status} schema`).toEqual([]);
  }
}
