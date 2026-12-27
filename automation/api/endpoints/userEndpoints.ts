import { ENV } from '../../framework/index.js';

/**
 * Sentinel service, Swagger tag "User" — paths and fixed headers (test-cases/user/README.md, DAT-002).
 * No URLs: the base URL is TEST_ENV_API_URL_SENTINEL in .env.
 */
export const userEndpoints = {
  retrieveByUserName: '/User/RetrieveByUserName/{userName}',

  /** The five required headers. X-User-Id is user A (QA_TENANT_A_USER), read at call time. */
  headers: (): Record<string, string> => ({
    'X-App-Id': '1',
    'X-Function-Id': '101001',
    'X-Function-Name': 'User Profile Registration',
    'X-User-Id': ENV.users.A.user,
    branchId: '1',
  }),
};
