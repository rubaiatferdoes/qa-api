import { BaseClient } from './BaseClient.js';
import type { HttpMethod, RequestOptions } from './BaseClient.js';
import type { ApiResponse } from '../types/api.js';

/**
 * A generic client for calls no resource client covers yet — chiefly the
 * auth-failure, malformed-request and contract tests, which must send
 * exactly what the test case says. Business actions belong in a resource
 * client (`automation/api/clients/<Tag>Client.ts`), not here.
 */
export class ApiClient extends BaseClient {
  call<T = unknown>(method: HttpMethod, path: string, opts?: RequestOptions): Promise<ApiResponse<T>> {
    return this.send<T>(method, path, opts);
  }
}
