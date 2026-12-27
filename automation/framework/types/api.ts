/**
 * The one generic envelope every API client wraps its response in.
 * Product-specific request/response shapes belong in their own files,
 * written by the generators — never add them here.
 */
export interface ApiResponse<T> {
  readonly status: number;
  readonly ok: boolean;
  readonly headers: Record<string, string>;
  readonly body: T;
  /** Raw text, kept alongside `body` for responses that aren't valid JSON. */
  readonly rawText: string;
}
