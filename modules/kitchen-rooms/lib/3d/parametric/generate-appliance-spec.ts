/**
 * Server-side: read a generated appliance image back into an ApplianceSpec
 * (which catalog appliance, body colour, handle finish, style, width) with an
 * OpenAI structured-output vision call, so the placed 3D appliance matches
 * the picture.
 */
import { resolveAssistantModelConfig, isReasoningModel, shouldFallBack } from "@/modules/kitchen-rooms/lib/ai/model-config";
import { APPLIANCE_STYLES, applianceSpecJsonSchema, sanitizeApplianceSpec, type ApplianceSpec } from "./appliance-spec";

export type GenerateApplianceSpecResult =
  | { ok: true; spec: ApplianceSpec; model: string }
  | { ok: false; unsupported: true; reason: string }
  | { ok: false; unsupported: false; error: string };

const STYLE_LINES = Object.entries(APPLIANCE_STYLES)
  .map(([kind, styles]) => `${kind}: ${styles.join(", ")}`)
  .join("\n");

const VISION_PROMPT = `You read a product image of one kitchen appliance so it can be placed in a 3D room using a parametric appliance model.

Rules:
- supported=false only when the image does not show a microwave, refrigerator, range/stove/oven with cooktop, cooktop, dishwasher or range hood. Then fill spec with any valid values.
- appliance: the closest kind. A wall oven or speed oven is "microwave" only if it is a countertop/built-in microwave; a freestanding oven with burners is "range"; a hob without oven is "cooktop"; a chimney or extractor is "range_hood".
- finishMaterial: stainless_steel for neutral brushed silver metal, black_stainless for dark metallic steel, matte_black for non-reflective black, or painted for coloured/enamel fronts. Do not classify a silver steel appliance as painted because of warm or coloured lighting.
- finishColor: #rrggbb of the body/front. For stainless_steel always return #dae2ed; for black_stainless always return #3a3b3d; for matte_black always return #1f2023. For painted, return the actual body hue, excluding shadows and highlights.
- hardwareFinish: the handle/knob finish (stainless, brass, matte_black, chrome, nickel).
- style: one of the styles allowed for the kind, else "standard":
${STYLE_LINES}
- hasWaterDispenser: true only when an external water/ice dispenser is clearly visible on the refrigerator front; otherwise false. Do not infer one from the refrigerator kind or style.
- width: overall width in inches, estimated from standard sizes (microwave 24-30, refrigerator 30-36, range 30 or 36, dishwasher 24, hood 30-48).
- name: short product name (2-5 words) describing this design, e.g. "Matte Black Microwave".`;

function responseSchema(): Record<string, unknown> {
  return {
    type: "object",
    additionalProperties: false,
    properties: {
      supported: { type: "boolean" },
      reason: { type: "string" },
      spec: applianceSpecJsonSchema(),
    },
    required: ["supported", "reason", "spec"],
  };
}

export async function generateApplianceSpec(
  input: { imageDataUrl: string; prompt: string; title?: string },
  apiKey: string,
  fetchImpl: typeof fetch = fetch,
): Promise<GenerateApplianceSpecResult> {
  const cfg = resolveAssistantModelConfig();
  const text = [`Request: ${input.prompt}`, input.title ? `Title: ${input.title}` : "", "Return the spec of the appliance shown in the image."]
    .filter(Boolean)
    .join("\n");
  const models = [cfg.model, ...(cfg.fallbackModel ? [cfg.fallbackModel] : [])];
  let lastError = "Appliance spec generation failed.";
  for (const model of models) {
    const body: Record<string, unknown> = {
      model,
      messages: [
        { role: "system", content: VISION_PROMPT },
        {
          role: "user",
          content: [
            { type: "text", text },
            { type: "image_url", image_url: { url: input.imageDataUrl, detail: "high" } },
          ],
        },
      ],
      response_format: {
        type: "json_schema",
        json_schema: { name: "appliance_spec", strict: true, schema: responseSchema() },
      },
    };
    if (isReasoningModel(model)) {
      body.reasoning_effort = "low";
      body.max_completion_tokens = 3000;
    } else {
      body.max_tokens = 600;
      body.temperature = 0;
    }
    let res: Response;
    try {
      res = await fetchImpl("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify(body),
      });
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
      continue;
    }
    if (!res.ok) {
      const t = await res.text().catch(() => "");
      lastError = `OpenAI ${res.status}: ${t.slice(0, 300)}`;
      if (shouldFallBack(res.status)) continue;
      return { ok: false, unsupported: false, error: lastError };
    }
    const data = (await res.json().catch(() => null)) as {
      choices?: Array<{ message?: { content?: string; refusal?: string } }>;
    } | null;
    const msg = data?.choices?.[0]?.message;
    if (msg?.refusal) return { ok: false, unsupported: false, error: `Model refused: ${msg.refusal}` };
    let parsed: { supported?: boolean; reason?: string; spec?: unknown };
    try {
      parsed = JSON.parse(msg?.content || "");
    } catch {
      lastError = "Appliance spec response was not valid JSON.";
      continue;
    }
    if (!parsed.supported) {
      return { ok: false, unsupported: true, reason: parsed.reason || "The image is not a supported appliance." };
    }
    const spec = sanitizeApplianceSpec(parsed.spec);
    if (!spec) {
      lastError = "Appliance spec was invalid.";
      continue;
    }
    return { ok: true, spec, model };
  }
  return { ok: false, unsupported: false, error: lastError };
}
