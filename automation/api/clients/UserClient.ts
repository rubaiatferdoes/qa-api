import type { APIRequestContext } from '@playwright/test';
import { BaseClient, ENV, apiUrlFor } from '../../framework/index.js';
import type { ApiResponse } from '../../framework/index.js';
import { userEndpoints } from '../endpoints/userEndpoints.js';

/** EP-001 200 body. Not documented (Q-001), so tests never assume field names. */
export type UserProfile = Record<string, unknown>;

export interface RetrieveOptions {
  /** Header changes on top of the fixed headers. `null` leaves that header out. */
  readonly headers?: Record<string, string | null>;
  /** Not given = user A's token · `null` = no Authorization header · text = that exact header value. */
  readonly authorizationHeader?: string | null;
  readonly query?: Record<string, string>;
}

/** The QA_API_EXTRA_HEADERS spelling of a header name, if .env lists it (matched case-insensitively). */
function extraHeaderName(name: string): string | undefined {
  return Object.keys(ENV.extraHeaders).find((key) => key.toLowerCase() === name.toLowerCase());
}

/**
 * Swagger tag "User" on the Sentinel service. Read-only: nothing is created, nothing to clean up.
 * Base URL: TEST_ENV_API_URL_SENTINEL (a missing variable fails with a clear message).
 */
export class UserClient extends BaseClient {
  constructor(request: APIRequestContext, token: string | undefined) {
    super(request, apiUrlFor('TEST_ENV_API_URL_SENTINEL'), { token });
  }

  /** The same client with another token (or none). */
  override withToken(token: string | undefined): this {
    return new UserClient(this.request, token) as this;
  }

  /** EP-001 GET /User/RetrieveByUserName/{userName} — "Retrieve user by user name". */
  retrieveUser(userName: string, options: RetrieveOptions = {}): Promise<ApiResponse<UserProfile>> {
    // Sent with the .env spelling, so this service's value replaces the QA_API_EXTRA_HEADERS one
    const headers = Object.entries({ ...userEndpoints.headers(), ...options.headers })
      .filter((entry): entry is [string, string] => entry[1] !== null)
      .map(([name, value]) => [extraHeaderName(name) ?? name, value]);
    return this.get<UserProfile>(userEndpoints.retrieveByUserName, {
      pathParams: { userName },
      query: options.query,
      headers: Object.fromEntries(headers),
      authorizationHeader: options.authorizationHeader,
    });
  }

  /** The URL path a request for this user name really goes to, after URL normalisation (finding F-2). */
  pathSentFor(userName: string): string {
    return new URL(this.buildUrl(userEndpoints.retrieveByUserName, { pathParams: { userName } })).pathname;
  }

  /** True when QA_API_EXTRA_HEADERS lists the header: BaseClient then always sends it (framework gap). */
  alwaysSends(header: string): boolean {
    return extraHeaderName(header) !== undefined;
  }
}
