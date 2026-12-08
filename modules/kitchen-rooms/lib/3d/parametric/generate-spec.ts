/**
 * Server-side: turn a design request into a ParametricObjectSpec with an
 * OpenAI structured-output call. The returned spec is sanitized; the model
 * cannot produce a value the Three.js builder does not support.
 */
import { THEME_NOTE } from "./generate-architectural-spec";
import { resolveAssistantModelConfig, isReasoningModel, shouldFallBack } from "@/modules/kitchen-rooms/lib/ai/model-config";
import {
  OBJECT_KINDS,
  KIND_DIMENSIONS,
  objectSpecJsonSchema,
  sanitizeObjectSpec,
  type ParametricObjectSpec,
} from "./spec";

export interface GenerateSpecInput {
  prompt: string;
  itemType: string;
  roomType: string;
  title?: string;
  /** Spec of the image being edited; the request then modifies it. */
  previousSpec?: ParametricObjectSpec | null;
  /** When present, the spec is corrected against this generated image. */
  imageDataUrl?: string;
  /** The project's current finishes. */
  theme?: string;
}

export type GenerateSpecResult =
  | { ok: true; spec: ParametricObjectSpec; model: string }
  | { ok: false; unsupported: true; reason: string }
  | { ok: false; unsupported: false; error: string };

function sizeTable(): string {
  return OBJECT_KINDS.map((k) => {
    const d = KIND_DIMENSIONS[k];
    return `${k}: W ${d.width[0]}-${d.width[2]}, D ${d.depth[0]}-${d.depth[2]}, H ${d.height[0]}-${d.height[2]}`;
  }).join("\n");
}

const SYSTEM_PROMPT = `You convert an interior-design object request into a strict parametric spec that a Three.js builder renders and an image model then illustrates. The 3D model and the picture are both generated from your spec, so every visual detail must be expressed through the spec fields.

Rules:
- supported=false only when the request is not a freestanding object of one of the kinds listed (e.g. a refrigerator, a cabinet run, a countertop, flooring, a whole room). Then fill spec with any valid values.
- Pick the single closest kind. Lamps hanging from the ceiling (pendant, chandelier) are "pendant"; sideboards, bookcases, dressers, nightstands are "storage"; potted plants are "planter"; a vase with stems is "vase" with plantStyle.
- Dimensions are inches, real-world, overall bounding box including legs, shade and plant. Pendant height includes the hanging cord from the ceiling. Typical ranges per kind:
${sizeTable()}
- Seat height: dining chair 17-19, counter stool 24-26, bar stool 29-31, sofa 17-19, bench 17-19. seatHeight must be below height. Use 0 for non-seating kinds.
- Colors are #rrggbb hex that match the request (e.g. walnut #6b4a32, natural oak #c89f6d, black metal #1f1f1f, brass #b08d57, white oak #d8c3a0, cream boucle #ece6da).
- primaryMaterial/primaryColor: the main body (seat and back of a chair, top of a table, body of a sofa or cabinet, shade of a lamp, pot of a planter, vessel of a vase, frame of a mirror or art piece, field color of a rug). secondaryMaterial/secondaryColor: legs, base, stem, cord. accentColor: hardware, flowers, the art/rug pattern color, and the seat cushion fabric when the main body is wood, metal or rattan.
- backStyle: curved_shell = one moulded shell from the seat up; curved_rail = two open back posts with a wide curved backrest panel across the top only (mid-century dining chairs); solid/upholstered = full back panel; slats, spindles, ladder, cross_x as named.
- Seating with a wood/metal/rattan frame and an upholstered seat pad (e.g. a walnut chair with a cream seat): primaryMaterial/primaryColor = the frame and back, secondaryMaterial/secondaryColor = the legs (usually the same wood as the frame), cushioned = true, accentColor = the cushion fabric colour. A fully upholstered chair or sofa uses primaryMaterial fabric or leather with the upholstery colour.
- Fields that do not apply to the kind still need valid values: use legStyle "none", legCount 0, backStyle "none", slatCount 1, hasArms false, cushioned false, drawerCount 0, doorCount 0, shelfCount 0, plantStyle "none" where irrelevant.
- legCount matches legStyle: pedestal/x_base 1, sled 2, otherwise 3 or 4.
- Vases and planters: width/depth/height are the whole object including flowers or plant; vesselWidth/vesselHeight are the vase or pot alone (a 15" wide bouquet often sits in a 5-7" wide vase). For other kinds set vesselWidth and vesselHeight to 0.
- Flower arrangements (plantStyle "flowers"): blooms lists each flower type with its petal colour and head count, largest group first (up to 4 groups). Forms: cluster = hydrangea, lilac, viburnum; rose = rose, peony, ranunculus, carnation; cup = tulip; daisy = daisy, gerbera, cosmos, anemone, sunflower; spike = delphinium, lavender, snapdragon, larkspur, stock, foxglove; spray = baby's breath, waxflower, small filler; lily = lily, orchid, calla; pompom = allium, craspedia, button mum. A lush bouquet has 12-30 heads in total; hydrangea-type clusters are big, so 3-7 of them fill a bouquet. foliage: none, sparse, lush (mixed leaves), eucalyptus (round silver-green leaves), trailing (cascading vines); foliageColor its green. arrangement: dome (rounded, compact), loose (airy, uneven, garden style), tall (narrow and upright), cascading (spilling down one side). For anything else use blooms [], foliage "none", arrangement "dome".
- name: short product name (2-5 words). description: one sentence of extra visual detail that does not contradict the fields.
- When a previous spec is given, apply only the requested change and keep everything else identical.`;

const VISION_PROMPT = `You are measuring a product image to rebuild the object as a parametric Three.js model. A draft spec (the one the image was drawn from) is given. Keep each draft value where the image agrees and correct every value the image contradicts: kind, overall width/depth/height (estimate inches from real-world references: seat height 18, counter stool seat 25, dining table top 30, door handle 36), part counts (legs, slats, drawers, doors, shelves, arms), leg and back styles, shade and vessel shapes, the vase/pot size relative to the whole object (vesselWidth/vesselHeight), every flower type in a bouquet with its colour and approximate head count (blooms), the greenery (foliage, foliageColor) and the arrangement shape, materials, and colours. A clear glass vase is primaryMaterial glass with a pale colour. Colours: the typical (median) colour of each part's lit, visible area as it appears in the picture, not its darkest shadow or brightest highlight. Always return supported=true.

${SYSTEM_PROMPT.split("\n").slice(2).join("\n")}`;

function responseSchema(): Record<string, unknown> {
  return {
    type: "object",
    additionalProperties: false,
    properties: {
      supported: { type: "boolean" },
      reason: { type: "string" },
      spec: objectSpecJsonSchema(),
    },
    required: ["supported", "reason", "spec"],
  };
}

export async function generateObjectSpec(
  input: GenerateSpecInput,
  apiKey: string,
  fetchImpl: typeof fetch = fetch,
): Promise<GenerateSpecResult> {
  const cfg = resolveAssistantModelConfig();
  const userParts = [
    `Request: ${input.prompt}`,
    `Item type chosen by the user: ${input.itemType}`,
    `Room: ${input.roomType}`,
  ];
  if (input.title) userParts.push(`Title: ${input.title}`);
  const withImage = Boolean(input.imageDataUrl);
  if (input.theme && !withImage) userParts.push(`${THEME_NOTE}\n${input.theme}`);
  if (input.previousSpec) {
    userParts.push(`${withImage ? "Draft spec the image was drawn from" : "Previous spec to modify"}:\n${JSON.stringify(input.previousSpec)}`);
  }
  if (withImage) userParts.push("Return the spec of the object shown in the image.");
  const userContent: unknown = withImage
    ? [
        { type: "text", text: userParts.join("\n") },
        { type: "image_url", image_url: { url: input.imageDataUrl, detail: "high" } },
      ]
    : userParts.join("\n");

  const models = [cfg.model, ...(cfg.fallbackModel ? [cfg.fallbackModel] : [])];
  let lastError = "Spec generation failed.";
  for (const model of models) {
    const body: Record<string, unknown> = {
      model,
      messages: [
        { role: "system", content: withImage ? VISION_PROMPT : SYSTEM_PROMPT },
        { role: "user", content: userContent },
      ],
      response_format: {
        type: "json_schema",
        json_schema: { name: "parametric_object", strict: true, schema: responseSchema() },
      },
    };
    if (isReasoningModel(model)) {
      body.reasoning_effort = withImage ? "low" : "none";
      body.max_completion_tokens = withImage ? 6000 : 1500;
      if (!withImage) body.temperature = 0;
    } else {
      body.max_tokens = 1500;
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
      const text = await res.text().catch(() => "");
      lastError = `OpenAI ${res.status}: ${text.slice(0, 300)}`;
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
      lastError = "Spec response was not valid JSON.";
      continue;
    }
    if (!parsed.supported) {
      return {
        ok: false,
        unsupported: true,
        reason: parsed.reason || "This item cannot be built as a 3D model from a spec.",
      };
    }
    return {
      ok: true,
      spec: sanitizeObjectSpec(parsed.spec, { name: input.title }),
      model,
    };
  }
  return { ok: false, unsupported: false, error: lastError };
}
