import { describe, expect, it } from "vitest";
import {
  ASSISTANT_SEED,
  DEFAULT_ASSISTANT_FALLBACK_MODEL,
  DEFAULT_ASSISTANT_MODEL,
  buildAssistantRequestBody,
  resolveAssistantModelConfig,
  shouldFallBack,
} from "../model-config";
import { stripNullArgs, toStrictSchema } from "../tools/strict";
import { getLumaChatTools } from "../tools/definitions";
import { safeValidateToolArgs } from "../tools/schemas";
import { buildTurnTrace } from "../tracing/turn-trace";

describe("resolveAssistantModelConfig", () => {
  it("uses the defaults with a same-tier fallback", () => {
    const cfg = resolveAssistantModelConfig({ NODE_ENV: "development" });
    expect(cfg.model).toBe(DEFAULT_ASSISTANT_MODEL);
    expect(cfg.fallbackModel).toBe(DEFAULT_ASSISTANT_FALLBACK_MODEL);
    expect(cfg.strictTools).toBe(false);
    expect(cfg.reasoningEffort).toBe("none");
  });

  it("reads the environment", () => {
    const cfg = resolveAssistantModelConfig({
      NODE_ENV: "production",
      OPENAI_ASSISTANT_MODEL: "gpt-4.1",
      OPENAI_ASSISTANT_FALLBACK_MODEL: "none",
      OPENAI_ASSISTANT_STRICT_TOOLS: "false",
      OPENAI_ASSISTANT_REASONING_EFFORT: "low",
    });
    expect(cfg).toEqual({ model: "gpt-4.1", fallbackModel: null, strictTools: false, reasoningEffort: "low" });
  });

  it("does not configure a fallback for a custom model unless asked", () => {
    expect(resolveAssistantModelConfig({ OPENAI_ASSISTANT_MODEL: "gpt-4o" }).fallbackModel).toBeNull();
  });

  it("honours eval overrides outside production only", () => {
    const o = { model: "gpt-4o", strict: "on", reasoning: "low" };
    const dev = resolveAssistantModelConfig({ NODE_ENV: "development" }, o);
    expect(dev).toMatchObject({ model: "gpt-4o", strictTools: true, reasoningEffort: "low" });
    const prod = resolveAssistantModelConfig({ NODE_ENV: "production" }, o);
    expect(prod).toMatchObject({ model: DEFAULT_ASSISTANT_MODEL, strictTools: false, reasoningEffort: "none" });
  });

  it("ignores an unknown reasoning effort", () => {
    expect(resolveAssistantModelConfig({ OPENAI_ASSISTANT_REASONING_EFFORT: "extreme" }).reasoningEffort).toBe("none");
  });
});

describe("buildAssistantRequestBody", () => {
  const input = { messages: [], tools: [], maxTokens: 800 };
  it("uses reasoning parameters for gpt-5 models", () => {
    const b = buildAssistantRequestBody("gpt-5.5", { reasoningEffort: "none" }, input);
    expect(b).toMatchObject({ reasoning_effort: "none", max_completion_tokens: 800, temperature: 0, seed: ASSISTANT_SEED });
    expect(b.max_tokens).toBeUndefined();
  });
  it("omits temperature and adds headroom when the model reasons", () => {
    const b = buildAssistantRequestBody("gpt-5.5", { reasoningEffort: "low" }, input);
    expect(b.temperature).toBeUndefined();
    expect(b.max_completion_tokens).toBe(4800);
  });
  it("uses classic parameters for gpt-4 models", () => {
    const b = buildAssistantRequestBody("gpt-4o", { reasoningEffort: "none" }, input);
    expect(b).toMatchObject({ max_tokens: 800, temperature: 0 });
    expect(b.reasoning_effort).toBeUndefined();
  });
});

describe("shouldFallBack", () => {
  it("falls back only on availability errors", () => {
    for (const s of [404, 408, 429, 500, 502, 503]) expect(shouldFallBack(s)).toBe(true);
    for (const s of [400, 401, 403, 413, 422]) expect(shouldFallBack(s)).toBe(false);
  });
});

describe("strict tool schemas", () => {
  const tools = getLumaChatTools();

  it("makes every object strict-compatible", () => {
    const check = (s: any, path: string) => {
      if (s?.type === "object" || (Array.isArray(s?.type) && s.type.includes("object")) || s?.properties) {
        expect(s.additionalProperties, path).toBe(false);
        expect([...s.required].sort(), path).toEqual(Object.keys(s.properties || {}).sort());
        for (const [k, v] of Object.entries(s.properties || {})) check(v, `${path}.${k}`);
      }
      if (s?.items) check(s.items, `${path}[]`);
    };
    for (const t of tools) check(toStrictSchema(t.function.parameters), t.function.name);
  });

  it("keeps required parameters non-nullable and makes optional ones nullable", () => {
    const move = tools.find((t) => t.function.name === "move_object")!;
    const original = move.function.parameters as any;
    const strict = toStrictSchema(original) as any;
    for (const key of Object.keys(original.properties)) {
      const nullable = JSON.stringify(strict.properties[key].type).includes("null");
      expect(nullable, key).toBe(!(original.required || []).includes(key));
    }
  });

  it("adds null to enums of optional parameters", () => {
    const s = toStrictSchema({ type: "object", properties: { wall: { type: "string", enum: ["north"] } } }) as any;
    expect(s.properties.wall).toEqual({ type: ["string", "null"], enum: ["north", null] });
  });

  it("does not mutate the source definitions", () => {
    const before = JSON.stringify(tools);
    tools.forEach((t) => toStrictSchema(t.function.parameters));
    expect(JSON.stringify(getLumaChatTools())).toBe(before);
  });

  it("round-trips strict nulls back to the original argument shape", () => {
    const raw = { catalogId: "base-standard-36", wall: "north", quantity: null, position: { x: 1, y: null }, ids: [null, "a"] };
    expect(stripNullArgs(raw)).toEqual({ catalogId: "base-standard-36", wall: "north", position: { x: 1 }, ids: [null, "a"] });
    expect(safeValidateToolArgs("add_catalog_object", stripNullArgs(raw)).success).toBe(true);
  });
});

describe("turn trace", () => {
  const base = {
    requestedModel: "gpt-5.5",
    servedModel: "gpt-5.4",
    strictTools: true,
    latencyMs: 1234,
    round: 1,
    toolCalls: [{ name: "add_catalog_object", args: { catalogId: "x" } }],
    previousResults: ["SUCCESS (add_catalog_object): ok", "FAILED (move_object): blocked", "SKIPPED (undo_redo): no"],
    correctionRequested: false,
    userText: "add a cabinet",
  };
  it("summarises results and flags a fallback", () => {
    const t = buildTurnTrace(base, {});
    expect(t.fellBack).toBe(true);
    expect(t.prevResults).toEqual({ success: 1, failed: 1, skipped: 1 });
    expect(t.prevFailures).toEqual(["FAILED (move_object): blocked"]);
    expect(t.tools).toEqual(["add_catalog_object"]);
  });
  it("omits user text and arguments unless enabled", () => {
    expect(JSON.stringify(buildTurnTrace(base, {}))).not.toContain("add a cabinet");
    const withText = buildTurnTrace(base, { LUMA_TRACE_TEXT: "true" }) as any;
    expect(withText.user).toBe("add a cabinet");
    expect(withText.args).toEqual([{ catalogId: "x" }]);
  });
});
