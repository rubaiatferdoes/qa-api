import fs from 'node:fs';
import path from 'node:path';
import { PROJECT_ROOT } from '../config/env.js';

type Json = Record<string, unknown>;

/** One operation from docs/api/endpoint-inventory.json (written by scripts/swagger_inventory.py). */
export interface InventoryEndpoint {
  readonly id: string;
  readonly method: string;
  readonly path: string;
  readonly status: string;
  readonly auth_required?: boolean;
  readonly responses?: Array<{ status: string; content_type: string | null; schema: string | null }>;
}

export interface ResponseSpec {
  readonly contentType?: string;
  /** A self-contained JSON schema ($refs inlined), or undefined when none is documented. */
  readonly schema?: object;
}

const isObject = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * The documented contract, read from the Swagger snapshot `/qa:configure`
 * saved. Answers "which statuses are documented for EP-003?" and "what
 * must a 201 body look like?" — the tests assert, this only looks things up.
 */
export class OpenApiContract {
  private static cached: OpenApiContract | undefined;
  private readonly byId: Map<string, InventoryEndpoint>;
  private readonly isV3: boolean;

  constructor(
    private readonly doc: Json,
    endpoints: readonly InventoryEndpoint[],
  ) {
    this.byId = new Map(endpoints.map((e) => [e.id, e]));
    this.isV3 = typeof doc.openapi === 'string';
  }

  /** The project's own snapshot (docs/api/), or another folder (the self-tests use samples/api/). */
  static load(dir: string = path.join(PROJECT_ROOT, 'docs', 'api')): OpenApiContract {
    const isDefault = dir === path.join(PROJECT_ROOT, 'docs', 'api');
    if (isDefault && OpenApiContract.cached) return OpenApiContract.cached;
    const snapshot = path.join(dir, 'openapi.snapshot.json');
    const inventory = path.join(dir, 'endpoint-inventory.json');
    if (!fs.existsSync(snapshot) || !fs.existsSync(inventory)) {
      throw new Error(`No Swagger snapshot in ${dir} — run /qa:configure first`);
    }
    const contract = new OpenApiContract(
      JSON.parse(fs.readFileSync(snapshot, 'utf-8')) as Json,
      (JSON.parse(fs.readFileSync(inventory, 'utf-8')) as { endpoints: InventoryEndpoint[] }).endpoints,
    );
    if (isDefault) OpenApiContract.cached = contract;
    return contract;
  }

  endpoint(epId: string): InventoryEndpoint {
    const found = this.byId.get(epId);
    if (!found) throw new Error(`${epId} is not in the endpoint inventory`);
    return found;
  }

  documentedStatuses(epId: string): string[] {
    return Object.keys(this.responsesOf(epId));
  }

  /** Exact code, its class (`4XX`) or `default`. */
  isDocumented(epId: string, status: number): boolean {
    const documented = this.documentedStatuses(epId).map((s) => s.toUpperCase());
    return documented.includes(String(status)) || documented.includes(`${String(status)[0]}XX`) || documented.includes('DEFAULT');
  }

  responseSpec(epId: string, status: number): ResponseSpec | undefined {
    const responses = this.responsesOf(epId);
    const raw = responses[String(status)] ?? responses[`${String(status)[0]}XX`] ?? responses.default;
    if (raw === undefined) return undefined;
    const response = this.resolveRef(raw);
    if (this.isV3) {
      const content = isObject(response.content) ? response.content : {};
      const types = Object.keys(content);
      const contentType = types.find((t) => t.includes('json')) ?? types[0];
      const media = contentType && isObject(content[contentType]) ? (content[contentType] as Json) : {};
      return { contentType, schema: media.schema ? this.toJsonSchema(media.schema, []) : undefined };
    }
    const op = this.operationOf(epId);
    const produces = (op.produces ?? this.doc.produces ?? []) as string[];
    return {
      contentType: response.schema ? (produces.find((t) => t.includes('json')) ?? produces[0] ?? 'application/json') : undefined,
      schema: response.schema ? this.toJsonSchema(response.schema, []) : undefined,
    };
  }

  /** The request body's schema, self-contained — for building payloads and boundary values. */
  requestSchema(epId: string): object | undefined {
    const op = this.operationOf(epId);
    if (this.isV3) {
      const body = op.requestBody ? this.resolveRef(op.requestBody) : undefined;
      const content = body && isObject(body.content) ? body.content : {};
      const type = Object.keys(content).find((t) => t.includes('json')) ?? Object.keys(content)[0];
      const media = type && isObject(content[type]) ? (content[type] as Json) : undefined;
      return media?.schema ? this.toJsonSchema(media.schema, []) : undefined;
    }
    const param = ((op.parameters ?? []) as unknown[]).map((p) => this.resolveRef(p)).find((p) => p.in === 'body');
    return param?.schema ? this.toJsonSchema(param.schema, []) : undefined;
  }

  private operationOf(epId: string): Json {
    const e = this.endpoint(epId);
    const paths = isObject(this.doc.paths) ? this.doc.paths : {};
    const item = isObject(paths[e.path]) ? (paths[e.path] as Json) : {};
    const op = item[e.method.toLowerCase()];
    if (!isObject(op)) throw new Error(`${epId} (${e.method} ${e.path}) is not in the Swagger snapshot`);
    return op;
  }

  private responsesOf(epId: string): Json {
    const op = this.operationOf(epId);
    return isObject(op.responses) ? op.responses : {};
  }

  private resolveRef(node: unknown, seen: string[] = []): Json {
    if (!isObject(node)) return {};
    const ref = node.$ref;
    if (typeof ref !== 'string') return node;
    if (!ref.startsWith('#/') || seen.includes(ref)) return {};
    let target: unknown = this.doc;
    for (const part of ref.slice(2).split('/')) {
      target = isObject(target) ? target[part.replace(/~1/g, '/').replace(/~0/g, '~')] : undefined;
    }
    return this.resolveRef(target, [...seen, ref]);
  }

  /** OpenAPI/Swagger schema → plain JSON schema: $refs inlined, `nullable` turned into a null type. */
  private toJsonSchema(node: unknown, seen: string[]): object {
    if (!isObject(node)) return {};
    if (typeof node.$ref === 'string') {
      if (seen.includes(node.$ref)) return {}; // a cycle: accept anything below this point
      return this.toJsonSchema(this.resolveRef(node), [...seen, node.$ref]);
    }
    const out: Json = {};
    for (const [key, value] of Object.entries(node)) {
      if (['discriminator', 'xml', 'example', 'examples', 'externalDocs', 'nullable', 'x-nullable'].includes(key)) continue;
      if (key === 'properties' && isObject(value)) {
        out.properties = Object.fromEntries(Object.entries(value).map(([k, v]) => [k, this.toJsonSchema(v, seen)]));
      } else if ((key === 'items' || key === 'additionalProperties' || key === 'not') && isObject(value)) {
        out[key] = this.toJsonSchema(value, seen);
      } else if (['allOf', 'oneOf', 'anyOf'].includes(key) && Array.isArray(value)) {
        out[key] = value.map((v) => this.toJsonSchema(v, seen));
      } else {
        out[key] = value;
      }
    }
    if (node.nullable === true || node['x-nullable'] === true) {
      if (typeof out.type === 'string') out.type = [out.type, 'null'];
      else if (out.enum && Array.isArray(out.enum)) out.enum = [...out.enum, null];
      else return { anyOf: [out, { type: 'null' }] };
    }
    return out;
  }
}
