import AjvModule from 'ajv';
import addFormatsModule from 'ajv-formats';
import type { ValidateFunction } from 'ajv';

// ajv and ajv-formats are CommonJS; under NodeNext their default export is the module itself.
const Ajv = AjvModule as unknown as typeof AjvModule.default;
const addFormats = addFormatsModule as unknown as typeof addFormatsModule.default;

const ajv = new Ajv({ allErrors: true, strict: false });
addFormats(ajv);
// OpenAPI's own formats — documentation hints, not validation rules
for (const format of ['int32', 'int64', 'float', 'double', 'byte', 'binary', 'password']) {
  ajv.addFormat(format, true);
}

const compiled = new WeakMap<object, ValidateFunction>();

/** Compiles (once per schema object) and validates `data`. Returns ajv's
 * error list as plain lines — the test decides what to do with them. */
export function validateAgainstSchema(
  _schemaName: string,
  schema: object,
  data: unknown,
): { valid: boolean; errors: string[] } {
  let validate = compiled.get(schema);
  if (!validate) {
    validate = ajv.compile(schema);
    compiled.set(schema, validate);
  }
  const valid = validate(data) as boolean;
  const errors = (validate.errors ?? []).map((e) => `${e.instancePath || '(root)'} ${e.message ?? ''}`.trim());
  return { valid, errors };
}
