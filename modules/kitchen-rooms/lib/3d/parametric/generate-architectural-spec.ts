/**
 * Server-side generation of ceiling and door specs.
 *
 * Two passes:
 *  1. design:  prompt -> spec (text only). The image is then drawn from it.
 *  2. reconcile: spec + the actual image -> corrected spec (vision). Image
 *     models do not follow every count and colour, so the 3D model is matched
 *     to the picture the user sees, not to the request alone.
 * The vision pass alone also converts an existing image (e.g. an older asset
 * with no spec) into a spec.
 */
import { resolveAssistantModelConfig, isReasoningModel, shouldFallBack } from "@/modules/kitchen-rooms/lib/ai/model-config";
import {
  ceilingSpecJsonSchema,
  doorSpecJsonSchema,
  sanitizeCeilingSpec,
  sanitizeDoorSpec,
  type CeilingSpec,
  type DoorSpec,
} from "./architectural-spec";
import { cabinetSpecJsonSchema, sanitizeCabinetSpec, type CabinetSpec } from "./cabinet-spec";
import { sanitizeWindowSpec, windowSpecJsonSchema, type WindowSpec } from "./window-spec";

export type ArchitecturalKind = "ceiling" | "door" | "window" | "cabinet";
export type ArchitecturalSpec = CeilingSpec | DoorSpec | WindowSpec | CabinetSpec;

export const THEME_NOTE =
  "Current project finishes. Colours the user names win. When the request asks to match, suit or relate to the current theme or room, or names no colour, pick colours and materials that coordinate with these finishes (a contrasting accent or a matching tone), not generic defaults:";

export interface ArchitecturalSpecInput {
  kind: ArchitecturalKind;
  prompt?: string;
  roomType?: string;
  title?: string;
  /** Spec being edited, or the draft the image was drawn from. */
  previousSpec?: ArchitecturalSpec | null;
  /** When present, the spec is read from / corrected against this image. */
  imageDataUrl?: string;
  /** Room size for scale hints, inches. */
  room?: { width: number; length: number; height: number };
  /** The project's current finishes, so "match our theme" has something to match. */
  theme?: string;
}

export type ArchitecturalSpecResult =
  | { ok: true; spec: ArchitecturalSpec; model: string }
  | { ok: false; error: string };

const CEILING_RULES = `Ceiling spec rules (inches, colours as #rrggbb):
- style: coffered (grid of crossing beams), tray (dropped perimeter soffit, raised centre), beamed (parallel beams one direction), slatted (dense linear slats), panel_molding (flat ceiling with applied moulding rectangles), flat.
- cofferSize = centre-to-centre bay size (coffers are typically 36-60). beamWidth 4-10, beamDepth 3-10 for coffers; beamed ceilings use cofferSize as beam spacing (24-72), beams 5-10 wide.
- cofferInset: stepped (each coffer has a lowered outer tier and a higher inner panel with a moulding ring), raised (bevelled raised centre panel), molding_frame (thin moulding rectangle inside the coffer), none.
- intersectionDetail: what sits where beams cross: square_block, diamond_block, rosette or none.
- perimeterBorder: flat band between wall and first beam (0-24).
- beamDirection (beamed and slatted): across_width = each beam spans the room's width wall to wall (beams parallel to the width); across_length = each beam spans the length. In a photo, beams running left-right across the frame from the camera's main wall usually span the width.
- recessedLights: per_coffer (one can centred in each coffer), grid, perimeter, none.
- centerFixture: chandelier (arms with candles), lantern (square open cage with X-braced sides and candles inside), drum (fabric drum shade), pendant_cluster (several dome pendants), linear (horizontal bar with several lights), medallion_only, none. fixtureArmCount = number of candles/arms/pendants (1-12). fixtureDiameter = width of the fixture body (lanterns 18-36, chandeliers 24-40). fixtureHeight = body height. fixtureDrop = chain length from ceiling to the top of the body. fixtureCount 1-3.
- Colours: fieldColor = ceiling plane/coffer fields, beamColor = beams/slats/soffit, trimColor = mouldings and blocks, fixtureMetalColor (brass #b08d57, aged brass #9c7a48, black #1f1f1f, chrome #c4cad0, bronze #5b4636).
- Fields that do not apply still need valid values.`;

const DOOR_RULES = `Door spec rules (inches, colours as #rrggbb):
- width/height = the door opening (single 28-36 x 80-96, double 48-72). leafCount 1 or 2.
- mount: hinged, sliding_barn (leaf hangs on a track in front of the wall), pocket.
- slabStyle: panel (stiles, rails and panels), flush (flat slab, optional grooves), plank (vertical boards, optional z/x/k brace), louvered.
- panelRowRatios: relative heights of panel rows top to bottom, per leaf (e.g. classic 2-panel shaker [1,1.3]; 3-panel [1,1,1]; 5-panel farmhouse [1,1,1,1,1]; six-panel colonial is panelCols 2 with [0.45,1.1,0.75]; full-lite glass door [1] with glassRowsFromTop 1; half-lite [1,1] with glassRowsFromTop 1).
- panelCols: panels side by side per leaf (1-3). panelProfile: shaker_flat, raised (bevelled raised field), recessed_molded (flat panel framed by moulding).
- glassRowsFromTop: how many panel rows from the top are glass. muntinCols x muntinRows = muntin grid inside each glass panel (1x1 = no muntins; French doors commonly 3x5 or 2x5 per leaf).
- topShape: square, arched (half-round head), eyebrow (shallow segmental arch). transom: glass or none.
- stileWidth 3-6, railWidth 3-8, leafThickness 1.375-2.25.
- leafMaterial painted, stained_wood or metal. frameColor = casing/jamb colour. casing flat, colonial, craftsman (thick head with cap). casingWidth 2.5-6.
- hardware: lever, knob, pull_bar, barn_handle. hardwareColor (brass #b08d57, black #1f1f1f, chrome #c4cad0, satin nickel #a8a9a4).
- Fields that do not apply still need valid values.`;

const WINDOW_RULES = `Window spec rules (inches, colours as #rrggbb):
- width/height = the whole window opening incl. any transom or arch (single units 24-48 wide, mulled groups up to 192). sillHeight = floor to the bottom of the window (kitchen over-sink 40-44, living 18-30, picture 12-24).
- windowType: double_hung (two vertical sashes, both slide; meeting rail in the middle), single_hung (same look, top fixed), casement (one full-height sash hinged at the side, crank at the bottom), awning (one sash hinged at the top), sliding (two sashes side by side), picture (one fixed pane).
- unitCount: identical units mulled side by side (a triple window is 3). mullionWidth = the post between units (2-6).
- topShape: square, arched (half-round head over the units), eyebrow (shallow segmental head). transomHeight: fixed rectangular pane across the top (0 = none).
- grillePattern: none, colonial (grid of bars; grilleCols x grilleRows panes per sash), prairie (narrow border panes around a large centre pane). grilleLowerSash false = only the upper sash of a hung window has the grid (e.g. 6-over-1).
- frameMaterial painted, stained_wood or metal (black steel/aluminium); frameWidth = sash stile/rail width (metal 1-1.5, wood 2-3).
- casing none/flat/colonial/craftsman in trimColor, casingWidth 2.5-6; stool = interior sill ledge with apron.
- Fields that do not apply still need valid values.`;

const CABINET_RULES = `Cabinet spec rules (inches, colours as #rrggbb):
- category: base (floor, under a counter; 34.5 tall incl. toe kick, 24 deep, 9-48 wide), wall (upper, 12-42 tall, 12 deep), tall (pantry/oven tower 84-96 tall, 24 deep), island (freestanding, 34.5-36 tall, 24-48 deep, 36-120 wide).
- height excludes the countertop and crown. width is the whole cabinet.
- zones: the front from top to bottom as horizontal bands. Each zone: kind drawer (drawer fronts), door (solid doors), glass_door, open (open shelf bay); heightRatio = relative band height; columns = fronts side by side in the band (1-4); shelves = shelves visible in open/glass bands (0 otherwise). Examples: standard base [drawer 0.2 x1, door 0.8 x2]; 3-drawer base [drawer 0.25 x1, drawer 0.35 x1, drawer 0.4 x1]; sink base [door 1 x2]; glass upper [glass_door 1 x2 shelves 2]; pantry [door 0.3 x2, door 0.7 x2]; island with drawers [drawer 0.25 x3, door 0.75 x3].
- frontStyle: shaker (5-piece flat recessed panel, ~2.25 frame), slim_shaker (~1 frame), slab (flat), raised_panel, beaded_shaker, beadboard, fluted (vertical half-round reeds), louvered, cathedral_arch (arched top on door panels). overlay full or inset (fronts sit inside a visible face frame).
- hardware: bar_pull, knob, cup_pull (bin pulls), edge_pull (finger pull on the top edge), none. pullLength 3-12.
- base: toe_kick (recessed plinth, baseHeight 4), legs (furniture feet, baseHeight 4-8), none. Wall cabinets: none.
- countertop (base/island only) with countertopColor/material (stone, wood, solid) and thickness; seatingOverhang = island top overhang at the back for stools (0-15). crown: moulding on top of wall/tall cabinets.
- sinkBasins: 0 for none, 1 single-bowl, 2 double-bowl. A requested sink cabinet/base gets one bowl by default; use the visible bowl count when correcting against an image. sinkMaterial: stainless_steel, white_ceramic or black_composite. faucet: include a faucet when requested or visibly shown; default true when the request asks for a sink cabinet.
- finishMaterial painted or stained_wood; interiorColor = colour inside open/glass bays.
- Fields that do not apply still need valid values.`;

const RULES: Record<ArchitecturalKind, string> = {
  ceiling: CEILING_RULES,
  door: DOOR_RULES,
  window: WINDOW_RULES,
  cabinet: CABINET_RULES,
};

function systemPrompt(kind: ArchitecturalKind, withImage: boolean): string {
  const head = withImage
    ? `You are measuring an interior-design image to rebuild it as a parametric 3D ${kind}. Fill the spec so a Three.js builder reproduces what the image actually shows: the style, every count (coffers, beams, panel rows and columns, muntins, arms/candles), the profiles, the fixture type and the colours sampled from the image: for each surface give the typical (median) colour of its lit, visible area as it appears in the picture, not its darkest shadow or brightest highlight (dark stained wood in a bright room is usually around #4a3020-#6a4630, not near-black). Where a draft spec is given, keep its values only where the image agrees with them and correct everything the image contradicts. Estimate sizes in inches from real-world references (recessed lights are about 6" across, doors are about 80" tall, standard door width 32-36", base cabinets are 34.5" tall and 24" deep, drawer pulls are 4-8" long, a window sash rail is about 2").`
    : `You convert an interior-design request into a strict parametric ${kind} spec. A Three.js builder renders it and an image model then illustrates it, so every visual detail must be expressed through the spec fields. When a previous spec is given, apply only the requested change and keep everything else identical.`;
  return `${head}\n\n${RULES[kind]}\n- name: short product name (2-5 words). description: one sentence of extra visual detail that does not contradict the fields.`;
}

export async function generateArchitecturalSpec(
  input: ArchitecturalSpecInput,
  apiKey: string,
  fetchImpl: typeof fetch = fetch,
): Promise<ArchitecturalSpecResult> {
  const cfg = resolveAssistantModelConfig();
  const withImage = Boolean(input.imageDataUrl);
  const textParts: string[] = [];
  if (input.prompt) textParts.push(`Request: ${input.prompt}`);
  if (input.roomType) textParts.push(`Room: ${input.roomType}`);
  if (input.title) textParts.push(`Title: ${input.title}`);
  if (input.room) {
    textParts.push(`Room size: ${Math.round(input.room.width)}" wide x ${Math.round(input.room.length)}" long x ${Math.round(input.room.height)}" ceiling height.`);
  }
  if (input.theme && !withImage) {
    textParts.push(`${THEME_NOTE}\n${input.theme}`);
  }
  if (input.previousSpec) {
    textParts.push(`${withImage ? "Draft spec the image was drawn from" : "Previous spec to modify"}:\n${JSON.stringify(input.previousSpec)}`);
  }
  if (withImage) textParts.push(`Return the spec of the ${input.kind} shown in the image.`);

  const userContent: unknown = withImage
    ? [
        { type: "text", text: textParts.join("\n") },
        { type: "image_url", image_url: { url: input.imageDataUrl, detail: "high" } },
      ]
    : textParts.join("\n");

  const schema = {
    ceiling: ceilingSpecJsonSchema,
    door: doorSpecJsonSchema,
    window: windowSpecJsonSchema,
    cabinet: cabinetSpecJsonSchema,
  }[input.kind]();
  const models = [cfg.model, ...(cfg.fallbackModel ? [cfg.fallbackModel] : [])];
  let lastError = "Spec generation failed.";
  for (const model of models) {
    const body: Record<string, unknown> = {
      model,
      messages: [
        { role: "system", content: systemPrompt(input.kind, withImage) },
        { role: "user", content: userContent },
      ],
      response_format: {
        type: "json_schema",
        json_schema: { name: `${input.kind}_spec`, strict: true, schema },
      },
    };
    if (isReasoningModel(model)) {
      // Reading counts and profiles off an image benefits from some thinking;
      // the user accepted a slower, more faithful conversion.
      body.reasoning_effort = withImage ? "low" : "none";
      body.max_completion_tokens = withImage ? 8000 : 2000;
      if (!withImage) body.temperature = 0;
    } else {
      body.max_tokens = 2000;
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
      return { ok: false, error: lastError };
    }
    const data = (await res.json().catch(() => null)) as {
      choices?: Array<{ message?: { content?: string; refusal?: string } }>;
    } | null;
    const msg = data?.choices?.[0]?.message;
    if (msg?.refusal) return { ok: false, error: `Model refused: ${msg.refusal}` };
    let parsed: unknown;
    try {
      parsed = JSON.parse(msg?.content || "");
    } catch {
      lastError = "Spec response was not valid JSON.";
      continue;
    }
    const spec = sanitizeArchitecturalSpec(input.kind, parsed, input.title);
    return { ok: true, spec, model };
  }
  return { ok: false, error: lastError };
}

export function sanitizeArchitecturalSpec(kind: ArchitecturalKind, raw: unknown, title?: string): ArchitecturalSpec {
  switch (kind) {
    case "ceiling":
      return sanitizeCeilingSpec(raw, title);
    case "door":
      return sanitizeDoorSpec(raw, title);
    case "window":
      return sanitizeWindowSpec(raw, title);
    case "cabinet":
      return sanitizeCabinetSpec(raw, title);
  }
}
