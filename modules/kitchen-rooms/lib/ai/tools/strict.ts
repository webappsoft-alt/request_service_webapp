/**
 * Strict function-calling support.
 *
 * OpenAI strict mode guarantees the model's arguments match the JSON schema,
 * but requires every property to be listed in `required` and
 * `additionalProperties: false` on every object. Optional parameters are
 * therefore made nullable here, and `stripNullArgs` turns the model's
 * explicit nulls back into omitted keys before Zod validation, so the rest of
 * the pipeline sees exactly the argument shape it saw before.
 */

type JsonSchema = Record<string, any>;

function makeNullable(schema: JsonSchema): JsonSchema {
  const out = { ...schema };
  if (Array.isArray(out.type)) {
    if (!out.type.includes("null")) out.type = [...out.type, "null"];
  } else if (typeof out.type === "string") {
    if (out.type !== "null") out.type = [out.type, "null"];
  } else {
    return { anyOf: [schema, { type: "null" }] };
  }
  if (Array.isArray(out.enum) && !out.enum.includes(null)) out.enum = [...out.enum, null];
  return out;
}

export function toStrictSchema(schema: JsonSchema): JsonSchema {
  if (!schema || typeof schema !== "object") return schema;
  const out: JsonSchema = { ...schema };
  if (out.type === "object" || out.properties) {
    const props: Record<string, JsonSchema> = out.properties || {};
    const required = new Set<string>(Array.isArray(out.required) ? out.required : []);
    const nextProps: Record<string, JsonSchema> = {};
    for (const [key, value] of Object.entries(props)) {
      const strictValue = toStrictSchema(value);
      nextProps[key] = required.has(key) ? strictValue : makeNullable(strictValue);
    }
    out.properties = nextProps;
    out.required = Object.keys(nextProps);
    out.additionalProperties = false;
  }
  if (out.items) out.items = toStrictSchema(out.items);
  for (const k of ["anyOf", "oneOf", "allOf"]) {
    if (Array.isArray(out[k])) out[k] = out[k].map(toStrictSchema);
  }
  return out;
}

/** Remove null-valued keys recursively (strict mode's encoding of "not provided"). */
export function stripNullArgs<T>(value: T): T {
  if (Array.isArray(value)) return value.map((v) => stripNullArgs(v)) as unknown as T;
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v === null) continue;
      out[k] = stripNullArgs(v);
    }
    return out as T;
  }
  return value;
}
