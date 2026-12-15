/**
 * Regression suite for defects found during end-to-end QA of the chat and
 * voice agents (see docs/qa/agent_qa_report.md for the test IDs).
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { executeToolCall, clearExecutionCache } from "../execution/engine";
import { createAgentContextManager } from "../context/agent-context";
import { claimsCompletedChange } from "../claim-guard";
import { getLumaChatTools } from "../tools/definitions";
import { ToolArgSchemas } from "../tools/schemas";
import { normalizeArchitecturalTranscript } from "../../voice/transcript-normalizer";
import type { ActionDispatcherContext } from "../action-registry";

function makeRoom(objects: any[] = []) {
  const project = {
    name: "QA Kitchen",
    roomType: "kitchen",
    dimensions: { widthInches: 168, lengthInches: 144, heightInches: 108 },
    objects,
    openings: [] as any[],
    materials: {},
  };
  // A tiny in-memory editor with real undo/redo semantics.
  const undo: any[] = [];
  const redo: any[] = [];
  const snap = () => JSON.parse(JSON.stringify(project.objects));
  const push = () => {
    undo.push(snap());
    redo.length = 0;
  };
  const spies = {
    onUpdateObject: vi.fn((id: string, updates: any) => {
      push();
      project.objects = project.objects.map((o: any) => (o.id === id ? { ...o, ...updates } : o));
    }),
    onDeleteObject: vi.fn((id: string) => {
      push();
      project.objects = project.objects.filter((o: any) => o.id !== id);
    }),
    onClearRoom: vi.fn(() => {
      push();
      project.objects = [];
    }),
    requestDestructiveConfirmation: vi.fn(),
    onUndo: vi.fn(() => {
      if (!undo.length) return false;
      redo.unshift(snap());
      project.objects = undo.pop();
      return true;
    }),
    onRedo: vi.fn(() => {
      if (!redo.length) return false;
      undo.push(snap());
      project.objects = redo.shift();
      return true;
    }),
  };
  const ctx = {
    ...spies,
    get project() {
      return project;
    },
    liveProject: true,
  } as unknown as ActionDispatcherContext;
  return { ctx, spies, project };
}

const cabinet = (id = "cab-1", extra: Record<string, unknown> = {}) => ({
  id,
  catalogId: "base-standard-36",
  name: 'Base Cabinet 36"',
  category: "base_cabinet",
  position: { x: 24, y: 0, z: 0 },
  rotation: 0,
  dimensions: { width: 36, height: 34.5, depth: 24 },
  ...extra,
});

describe("QA regressions: destructive confirmation (QA-CHAT-014)", () => {
  beforeEach(() => clearExecutionCache());

  it("ignores a model-supplied confirmed:true and only raises the prompt", async () => {
    const { ctx, spies, project } = makeRoom([cabinet()]);
    const res = await executeToolCall("clear_room", { confirmed: true }, { dispatcherContext: ctx, dedupCooldownMs: 0 });
    expect(res.success).toBe(false);
    expect(res.requiresConfirmation).toBe(true);
    expect(spies.onClearRoom).not.toHaveBeenCalled();
    expect(spies.requestDestructiveConfirmation).toHaveBeenCalledTimes(1);
    expect(project.objects).toHaveLength(1);
  });

  it("clears only when the confirmation UI passes confirmedDestructive", async () => {
    const { ctx, spies, project } = makeRoom([cabinet()]);
    const res = await executeToolCall("clear_room", {}, { dispatcherContext: ctx, dedupCooldownMs: 0, confirmedDestructive: true });
    expect(res.success).toBe(true);
    expect(spies.onClearRoom).toHaveBeenCalledTimes(1);
    expect(project.objects).toHaveLength(0);
  });

  it("does not ask to clear a room that is already empty", async () => {
    const { ctx, spies } = makeRoom([]);
    const res = await executeToolCall("clear_room", {}, { dispatcherContext: ctx, dedupCooldownMs: 0 });
    expect(res.success).toBe(false);
    expect(res.message).toMatch(/already empty/i);
    expect(spies.requestDestructiveConfirmation).not.toHaveBeenCalled();
  });
});

describe("QA regressions: undo / redo tool (QA-CHAT-004)", () => {
  beforeEach(() => clearExecutionCache());

  it("is exposed to the model as its own tool with an operation it can discover", () => {
    const names = getLumaChatTools().map((t) => t.function.name);
    expect(names).toContain("undo_redo");
    expect(ToolArgSchemas.undo_redo.safeParse({ action: "undo" }).success).toBe(true);
    expect(ToolArgSchemas.undo_redo.safeParse({ action: "rewind" }).success).toBe(false);
  });

  it("really restores the previous state and reports it", async () => {
    const { ctx, project } = makeRoom([cabinet()]);
    await executeToolCall("customize_object", { targetName: "cab-1", finishColor: "navy" }, { dispatcherContext: ctx, dedupCooldownMs: 0 });
    expect(project.objects[0].finishColor).toBeTruthy();
    const res = await executeToolCall("undo_redo", { action: "undo" }, { dispatcherContext: ctx, dedupCooldownMs: 0 });
    expect(res.success).toBe(true);
    expect(project.objects[0].finishColor).toBeUndefined();
    const again = await executeToolCall("undo_redo", { action: "redo" }, { dispatcherContext: ctx, dedupCooldownMs: 0 });
    expect(again.success).toBe(true);
    expect(project.objects[0].finishColor).toBeTruthy();
  });

  it("fails honestly when there is nothing to undo", async () => {
    const { ctx } = makeRoom([cabinet()]);
    const res = await executeToolCall("undo_redo", { action: "undo" }, { dispatcherContext: ctx, dedupCooldownMs: 0 });
    expect(res.success).toBe(false);
    expect(res.message).toMatch(/nothing to undo/i);
  });

  it("treats a locked editor (undefined result) as a failure, not a success", async () => {
    const { ctx } = makeRoom([cabinet()]);
    (ctx as any).onUndo = () => undefined;
    const res = await executeToolCall("undo_redo", { action: "undo" }, { dispatcherContext: ctx, dedupCooldownMs: 0 });
    expect(res.success).toBe(false);
    expect(res.message).toMatch(/blocked/i);
  });

  it("routes the legacy set_viewport_mode undo action to the verified tool", async () => {
    const { ctx } = makeRoom([cabinet()]);
    const res = await executeToolCall("set_viewport_mode", { action: "undo" }, { dispatcherContext: ctx, dedupCooldownMs: 0 });
    // Empty history: the old path silently returned "OK".
    expect(res.success).toBe(false);
  });
});

describe("QA regressions: dimension and position validation (QA-ADV-008..011)", () => {
  beforeEach(() => clearExecutionCache());

  it.each([
    [{ widthInches: 19685 }, /width/],
    [{ widthInches: -20 }, /width/],
    [{ heightInches: 0 }, /height/],
    [{ depthInches: 900 }, /depth/],
  ])("refuses %o instead of silently clamping and leaves the item unchanged", async (args, re) => {
    const { ctx, spies, project } = makeRoom([cabinet()]);
    const res = await executeToolCall("move_object", { targetName: "cab-1", ...args }, { dispatcherContext: ctx, dedupCooldownMs: 0 });
    expect(res.success).toBe(false);
    expect(res.message).toMatch(re);
    expect(spies.onUpdateObject).not.toHaveBeenCalled();
    expect(project.objects[0].dimensions.width).toBe(36);
  });

  it("keeps a nudged item inside the room on the far wall", async () => {
    const { ctx, project } = makeRoom([cabinet()]);
    // x 24 + 120 = 144 would put the 36in cabinet 12in through the east wall.
    const res = await executeToolCall("move_object", { targetName: "cab-1", nudgeX: 120 }, { dispatcherContext: ctx, dedupCooldownMs: 0 });
    expect(res.success).toBe(true);
    expect(project.objects[0].position.x).toBe(168 - 36);
    expect(res.message).toMatch(/cannot leave the room/);
  });

  it("rejects an out-of-range nudge (400in) without moving anything", async () => {
    const { ctx, project } = makeRoom([cabinet()]);
    const res = await executeToolCall("move_object", { targetName: "cab-1", nudgeX: 400 }, { dispatcherContext: ctx, dedupCooldownMs: 0 });
    expect(res.success).toBe(false);
    expect(project.objects[0].position.x).toBe(24);
  });

  it("scales decor uniformly but keeps cabinet height", async () => {
    const vase = {
      id: "vase-1",
      catalogId: "decor-vase-pampas",
      name: "Vase",
      category: "decor",
      position: { x: 80, y: 0, z: 80 },
      rotation: 0,
      dimensions: { width: 10, height: 20, depth: 10 },
    };
    const { ctx, project } = makeRoom([cabinet(), vase]);
    await executeToolCall("update_object", { targetName: "vase-1", scaleFactor: 1.5 }, { dispatcherContext: ctx, dedupCooldownMs: 0 });
    await executeToolCall("update_object", { targetName: "cab-1", scaleFactor: 1.1 }, { dispatcherContext: ctx, dedupCooldownMs: 0 });
    const v = project.objects.find((o: any) => o.id === "vase-1");
    const c = project.objects.find((o: any) => o.id === "cab-1");
    expect(v.dimensions).toEqual({ width: 15, height: 30, depth: 15 });
    expect(c.dimensions).toEqual({ width: 39.6, height: 34.5, depth: 24 });
  });
});

describe("QA regressions: context references (QA-CTX-003/004)", () => {
  beforeEach(() => clearExecutionCache());

  it("resolves 'the last one you added' to the most recently created object", () => {
    const mgr = createAgentContextManager();
    const placed = [cabinet("a"), cabinet("b")];
    mgr.setSelectedObject("a", 'Base Cabinet 36"');
    mgr.setLastCreatedObject("b", 'Base Cabinet 36"', "base_cabinet");
    expect(mgr.resolveObjectReference("the last one you added", placed)?.id).toBe("b");
  });

  it("never resolves a pronoun to an object that was deleted", () => {
    const mgr = createAgentContextManager();
    mgr.setLastModifiedObject("gone", "Old Cabinet");
    expect(mgr.resolveObjectReference("it", [cabinet("other")])).toBeNull();
  });

  it("records exact added/removed ids for later turns", async () => {
    const mgr = createAgentContextManager();
    const { ctx } = makeRoom([cabinet("a"), cabinet("b")]);
    const res = await executeToolCall("delete_object", { objectIds: ["b"] }, { dispatcherContext: ctx, contextManager: mgr, dedupCooldownMs: 0 });
    expect(res.success).toBe(true);
    expect(res.removedIds).toEqual(["b"]);
    expect(mgr.getContext().recentActions[0].result.message).toMatch(/removed ids: b/);
  });
});

describe("QA regressions: explicit object targeting", () => {
  beforeEach(() => clearExecutionCache());

  const hood = (id: string) => ({
    id,
    catalogId: "chimney-hood",
    name: "Chimney Hood",
    category: "appliance",
    position: { x: 60, y: 60, z: 0 },
    rotation: 0,
    dimensions: { width: 30, height: 24, depth: 18 },
  });
  const fridge = {
    id: "fridge-1",
    catalogId: "refrigerator",
    name: "Refrigerator",
    category: "appliance",
    position: { x: 120, y: 0, z: 60 },
    rotation: 0,
    dimensions: { width: 30, height: 72, depth: 30 },
  };

  it("updates the uniquely named hood instead of a different selected appliance", async () => {
    const { ctx, project } = makeRoom([fridge, hood("hood-1")]);
    const contextManager = createAgentContextManager();
    contextManager.setSelectedObject("fridge-1", "Refrigerator");
    contextManager.addUserTurn(
      "The chimney we are currently using must be replaced with a modern design.",
    );

    const result = await executeToolCall(
      "customize_object",
      { targetName: "selected", applianceStyle: "curved_glass_hood" },
      { dispatcherContext: ctx, contextManager, dedupCooldownMs: 0 },
    );

    expect(result.success).toBe(true);
    expect(project.objects.find((object) => object.id === "hood-1").applianceStyle).toBe(
      "curved_glass_hood",
    );
    expect(project.objects.find((object) => object.id === "fridge-1").applianceStyle).toBeUndefined();
  });

  it("stops rather than editing the selection when no named hood is placed", async () => {
    const { ctx, spies } = makeRoom([fridge]);
    const contextManager = createAgentContextManager();
    contextManager.setSelectedObject("fridge-1", "Refrigerator");
    contextManager.addUserTurn("Please modernize the chimney design.");

    const result = await executeToolCall(
      "customize_object",
      { targetName: "selected", applianceStyle: "curved_glass_hood" },
      { dispatcherContext: ctx, contextManager, dedupCooldownMs: 0 },
    );

    expect(result.success).toBe(false);
    expect(result.message).toMatch(/couldn't find a placed hood/i);
    expect(spies.onUpdateObject).not.toHaveBeenCalled();
  });

  it("stops rather than guessing when multiple named hoods are placed", async () => {
    const { ctx, spies } = makeRoom([fridge, hood("hood-1"), hood("hood-2")]);
    const contextManager = createAgentContextManager();
    contextManager.setSelectedObject("fridge-1", "Refrigerator");
    contextManager.addUserTurn("Please modernize the chimney design.");

    const result = await executeToolCall(
      "customize_object",
      { targetName: "selected", applianceStyle: "curved_glass_hood" },
      { dispatcherContext: ctx, contextManager, dedupCooldownMs: 0 },
    );

    expect(result.success).toBe(false);
    expect(result.message).toMatch(/found 2 objects matching "hood"/i);
    expect(result.message).toMatch(/No changes were made/);
    expect(spies.onUpdateObject).not.toHaveBeenCalled();
  });
});

describe("QA regressions: explicit object targeting across input modes", () => {
  beforeEach(() => clearExecutionCache());

  const wallCabinet = (id: string) => ({
    id,
    catalogId: "wall-standard-36",
    name: 'Upper Cabinet 36"',
    category: "wall_cabinet",
    position: { x: 24, y: 72, z: 0 },
    rotation: 0,
    dimensions: { width: 36, height: 30, depth: 12 },
  });
  const inputModes = [
    ["typed text", (text: string) => text],
    ["live voice transcript", normalizeArchitecturalTranscript],
    ["recorded audio transcript", normalizeArchitecturalTranscript],
  ] as const;
  const chimney = {
    id: "chimney-1",
    catalogId: "appliance-hood-36",
    name: "Chimney Hood",
    category: "appliance",
    position: { x: 60, y: 60, z: 0 },
    rotation: 0,
    dimensions: { width: 36, height: 24, depth: 18 },
  };
  const refrigerator = {
    id: "refrigerator-1",
    catalogId: "appliance-fridge-36",
    name: "French Door Refrigerator 36\"",
    category: "appliance",
    position: { x: 120, y: 0, z: 60 },
    rotation: 0,
    dimensions: { width: 36, height: 72, depth: 36 },
  };
  const request =
    "I selected the chimney, but please change the refrigerator design to something more modern.";
  const cabinetDesignRequest =
    "Please change the design of the wall cabinet with something better than this.";

  it.each(inputModes)(
    "targets the explicitly named refrigerator for %s despite another selection",
    async (_mode, prepareTranscript) => {
      const { ctx, spies } = makeRoom([chimney, refrigerator]);
      ctx.selectedObjectId = "chimney-1";
      const contextManager = createAgentContextManager();
      contextManager.setSelectedObject("chimney-1", "Chimney Hood");
      contextManager.addUserTurn(prepareTranscript(request));

      const result = await executeToolCall(
        "customize_object",
        {
          targetName: "selected",
          applyToAllCabinets: true,
          cabinetTypes: ["upper"],
          applianceStyle: "stainless_steel",
        },
        { dispatcherContext: ctx, contextManager, dedupCooldownMs: 0 },
      );

      expect(result.success).toBe(true);
      expect(spies.onUpdateObject).toHaveBeenCalledWith(
        "refrigerator-1",
        expect.objectContaining({ applianceStyle: "stainless_steel" }),
      );
      expect(spies.onUpdateObject).not.toHaveBeenCalledWith(
        "chimney-1",
        expect.anything(),
      );
    },
  );

  it.each(inputModes)(
    "applies a category-level cabinet design without selection for %s",
    async (_mode, prepareTranscript) => {
      const { ctx, spies } = makeRoom([
        wallCabinet("upper-left"),
        wallCabinet("upper-middle"),
        wallCabinet("upper-right"),
      ]);
      const contextManager = createAgentContextManager();
      contextManager.addUserTurn(prepareTranscript(cabinetDesignRequest));

      const result = await executeToolCall(
        "customize_object",
        { targetName: "selected", doorStyle: "slab" },
        { dispatcherContext: ctx, contextManager, dedupCooldownMs: 0 },
      );

      expect(result.success).toBe(true);
      expect(spies.onUpdateObject).toHaveBeenCalledTimes(3);
    },
  );

  it("keeps explicit plural requests as group edits", async () => {
    const { ctx, spies } = makeRoom([
      wallCabinet("upper-left"),
      wallCabinet("upper-middle"),
      wallCabinet("upper-right"),
    ]);
    const contextManager = createAgentContextManager();
    contextManager.addUserTurn("Please change all wall cabinets to a modern style.");

    const result = await executeToolCall(
      "customize_object",
      {
        applyToAllCabinets: true,
        cabinetTypes: ["upper"],
        doorStyle: "slab",
      },
      { dispatcherContext: ctx, contextManager, dedupCooldownMs: 0 },
    );

    expect(result.success).toBe(true);
    expect(spies.onUpdateObject).toHaveBeenCalledTimes(3);
    expect(spies.onUpdateObject).toHaveBeenCalledWith(
      "upper-middle",
      expect.objectContaining({ doorStyle: "slab" }),
    );
  });

  it("asks for a location instead of moving an arbitrary cabinet when none is selected", async () => {
    const { ctx, spies } = makeRoom([
      wallCabinet("upper-left"),
      wallCabinet("upper-middle"),
      wallCabinet("upper-right"),
    ]);
    const contextManager = createAgentContextManager();
    contextManager.addUserTurn("Move the wall cabinet closer to the window.");

    const result = await executeToolCall(
      "move_object",
      { targetName: "selected", nudgeX: 12 },
      { dispatcherContext: ctx, contextManager, dedupCooldownMs: 0 },
    );

    expect(result.success).toBe(false);
    expect(result.message).toMatch(/found 3 objects.*doesn't identify one/i);
    expect(result.message).toMatch(/tell me its location/i);
    expect(result.message).toMatch(/No changes were made/);
    expect(spies.onUpdateObject).not.toHaveBeenCalled();
  });
});

describe("QA regressions: hallucinated success guard (QA-CHAT-019)", () => {
  it.each([
    "The room has been cleared.",
    "I've added a base cabinet to the north wall.",
    "The last change has been undone successfully.",
    "The base cabinet is now sage green.",
  ])("flags a completion claim: %s", (reply) => {
    expect(claimsCompletedChange(reply)).toBe(true);
  });

  it.each([
    "Which wall should the cabinet go on?",
    "I couldn't find a red sofa in the room.",
    "We don't have sofas in our catalog.",
    "Please confirm with yes or cancel with no.",
    "The room has not been cleared yet.",
  ])("does not flag a non-claim: %s", (reply) => {
    expect(claimsCompletedChange(reply)).toBe(false);
  });
});

describe("QA regressions: transcript normalizer precision (QA-VOICE-002..006)", () => {
  it.each([
    ["add a coffee table", "add a coffee table"],
    ["add a base cabinet on the north wall", "add a base cabinet on the north wall"],
    ["the window is covered by cabinets", "the window is covered by cabinets"],
    ["move it 12 inches and 24 more", "move it 12 inches and 24 more"],
    ["replace it with 24 inch cabinet", "replace it with 24 inch cabinet"],
    ["put 2 in the corner", "put 2 in the corner"],
    ["add a glass shower", "add a glass shower"],
    ["add a freestanding tub", "add a freestanding tub"],
    ["add flowers on the table", "add flowers on the table"],
    ["make it a warm design", "make it a warm design"],
    ["show designs for walls", "show designs for walls"],
    ["add for boys", "add for boys"],
    ["show me the world designs", "show me the world designs"],
    ["do not add floor designs", "do not add floor designs"],
  ])("leaves correct speech unchanged: %s", (input, expected) => {
    expect(normalizeArchitecturalTranscript(input)).toBe(expected);
  });

  it.each([
    ["add thirty six base cabnit", /36 base cabinet/],
    ["resize it to 24 in", /24 inches/],
    ["add upper cabinets", /upper cabinets/],
    ["show the chikney", /chimney hood/],
  ])("still corrects real mishearings: %s", (input, re) => {
    expect(normalizeArchitecturalTranscript(input).toLowerCase()).toMatch(re);
  });
});

describe("QA regressions: hood replacement and relative rotation (QA-KIT-007, QA-KIT-015)", () => {
  beforeEach(() => clearExecutionCache());

  it("replaces an existing hood over the same range instead of stacking a second one", async () => {
    const range = {
      id: "range-1",
      catalogId: "appliance-range-30",
      name: 'Gas Range 30"',
      category: "appliance",
      position: { x: 42, y: 0, z: 0 },
      rotation: 0,
      dimensions: { width: 30, height: 36, depth: 26 },
    };
    const oldHood = {
      id: "hood-1",
      catalogId: "appliance-hood-36",
      name: 'Stainless Range Hood 36"',
      category: "appliance",
      position: { x: 39, y: 66, z: 0 },
      rotation: 0,
      dimensions: { width: 36, height: 30, depth: 20 },
    };
    const { ctx, project } = makeRoom([range, oldHood]);
    let n = 0;
    (ctx as any).onAddObject = (item: any, pos: any) => {
      project.objects = [
        ...project.objects,
        {
          id: `new-${++n}`,
          catalogId: item.id,
          name: item.name,
          category: item.category,
          renderType: item.renderType,
          position: { x: pos.x, y: pos.y, z: pos.z },
          rotation: pos.rotation,
          dimensions: { ...item.defaultDimensions },
        },
      ];
    };
    const res = await executeToolCall(
      "add_catalog_object",
      { catalogId: "appliance-hood-36", wall: "north" },
      { dispatcherContext: ctx, dedupCooldownMs: 0 },
    );
    expect(res.success).toBe(true);
    const hoods = project.objects.filter((o: any) => /hood/i.test(o.catalogId));
    expect(hoods).toHaveLength(1);
    expect(hoods[0].id).not.toBe("hood-1");
    expect(res.message).toMatch(/Replaced the existing/);
  });

  it("rotateByDegrees turns relative to the current rotation", async () => {
    const { ctx, project } = makeRoom([cabinet("c", { rotation: 90 })]);
    const res = await executeToolCall("move_object", { targetName: "c", rotateByDegrees: 90 }, { dispatcherContext: ctx, dedupCooldownMs: 0 });
    expect(res.success).toBe(true);
    expect(project.objects[0].rotation).toBe(180);
    await executeToolCall("move_object", { targetName: "c", rotateByDegrees: -270 }, { dispatcherContext: ctx, dedupCooldownMs: 0 });
    expect(project.objects[0].rotation).toBe(270);
  });
});

describe("QA regressions: room-wide countertop design and corner guardrail (QA-PAR-004, QA-PAR-003)", () => {
  beforeEach(() => clearExecutionCache());

  it("applies a named countertop preset to the whole room and every per-item override", async () => {
    const { ctx, project } = makeRoom([cabinet("a", { countertopDesign: "carrara_marble" }), cabinet("b")]);
    let applied: any = null;
    (ctx as any).onApplyMaterials = (u: any) => {
      applied = u;
    };
    const res = await executeToolCall(
      "apply_materials_palette",
      { countertopDesign: "calacatta_gold" },
      { dispatcherContext: ctx, dedupCooldownMs: 0 },
    );
    expect(res.success).toBe(true);
    expect(applied?.countertop?.name).toBe("Calacatta Gold Quartz");
    expect(project.objects.find((o: any) => o.id === "a").countertopDesign).toBe("calacatta_gold");
  });

  it("rejects an unknown countertop design without changing anything", async () => {
    const { ctx } = makeRoom([cabinet()]);
    const spy = vi.fn();
    (ctx as any).onApplyMaterials = spy;
    const res = await executeToolCall("apply_materials_palette", { countertopDesign: "unobtainium" }, { dispatcherContext: ctx, dedupCooldownMs: 0 });
    expect(res.success).toBe(false);
    expect(spy).not.toHaveBeenCalled();
  });

  it("does not give a south-wall tub the corner named for a shower in the same sentence", async () => {
    const mgr = createAgentContextManager();
    mgr.addUserTurn("Put a glass shower in the north west corner and a freestanding tub on the south wall.");
    const { ctx, project } = makeRoom([]);
    const calls: any[] = [];
    (ctx as any).onAddObject = (item: any, opts: any) => {
      calls.push(opts);
      project.objects = [
        ...project.objects,
        { id: `n${project.objects.length}`, catalogId: item.id, name: item.name, category: item.category, position: { x: 0, y: 0, z: 0 }, rotation: 0, dimensions: { ...item.defaultDimensions } },
      ];
    };
    const res = await executeToolCall("add_catalog_object", { catalogId: "bath-tub-freestanding", wall: "south" }, { dispatcherContext: ctx, contextManager: mgr, dedupCooldownMs: 0 });
    expect(res.success).toBe(true);
    // Corner placement would pass explicit corner coordinates; the wall request
    // must reach the editor as a south-wall placement.
    expect(calls).toEqual([{ wall: "south" }]);
  });
});

describe("QA regressions: templates never silently replace a user's layout (QA-UI-004)", () => {
  beforeEach(() => clearExecutionCache());

  it("refuses to replace placed items unless the user consented", async () => {
    const { ctx } = makeRoom([cabinet()]);
    const spy = vi.fn();
    (ctx as any).onApplyTemplate = spy;
    const res = await executeToolCall("apply_template", { templateId: "kitchen-l-island" }, { dispatcherContext: ctx, dedupCooldownMs: 0 });
    expect(res.success).toBe(false);
    expect(res.message).toMatch(/NOT APPLIED/);
    expect(spy).not.toHaveBeenCalled();
  });

  it("applies with explicit consent and reports what it replaced", async () => {
    const { ctx, project } = makeRoom([cabinet()]);
    const spy = vi.fn((tmpl: any) => {
      project.objects = tmpl.objects.map((o: any, i: number) => ({ ...o, id: `t-${i}` }));
    });
    (ctx as any).onApplyTemplate = spy;
    const res = await executeToolCall(
      "apply_template",
      { templateId: "kitchen-l-island", replaceExisting: true },
      { dispatcherContext: ctx, dedupCooldownMs: 0 },
    );
    expect(spy).toHaveBeenCalledTimes(1);
    expect(res.message).toMatch(/replaced 1 previous item/);
  });
});

import { toReceiptItem } from "../receipt";
describe("QA regressions: verified change receipt (QA-UX-002)", () => {
  it("lists real outcomes without internal ids", () => {
    expect(
      toReceiptItem("add_catalog_object", {
        success: true,
        message: 'Added Base Cabinet 36" to the north wall. [added ids: obj-1-abc]',
      }),
    ).toEqual({ ok: true, text: 'Added Base Cabinet 36" to the north wall.' });
    expect(
      toReceiptItem("delete_object", { success: false, message: "None of these ids exist in the room: x. Nothing was removed." }),
    ).toEqual({ ok: false, text: "None of these ids exist in the room: x." });
  });

  it("omits silent navigation, skipped calls and pending confirmations", () => {
    expect(toReceiptItem("set_viewport_mode", { success: true, message: "OK" })).toBeNull();
    expect(toReceiptItem("undo_redo", { success: true, message: "Undid 1 change." })).toBeNull();
    expect(toReceiptItem("undo_redo", { success: false, message: "Nothing to undo." })).toEqual({
      ok: false,
      text: "Nothing to undo.",
    });
    expect(toReceiptItem("add_catalog_object", { success: true, skipped: true, message: "Skipped" })).toBeNull();
    expect(toReceiptItem("clear_room", { success: false, requiresConfirmation: true, message: "NOT CLEARED YET" })).toBeNull();
  });
});

import { asksToClearRoom, isPureQuestion, requestedHistorySteps } from "../turn-guards";
describe("QA regressions: per-turn guards (QA-CHAT-021..023)", () => {
  it.each(["what did you just change?", "which cabinet is on the north wall?", "is the fridge on the west wall?"])(
    "treats '%s' as a question that must not edit the room",
    (t) => expect(isPureQuestion(t)).toBe(true),
  );
  it.each(["what if you make it blue", "can you add a sink", "add a sink", "how about you move the fridge", "Did you add the sink? If not, add it."])(
    "treats '%s' as a request",
    (t) => expect(isPureQuestion(t)).toBe(false),
  );
  it("caps undo at what was asked", () => {
    expect(requestedHistorySteps("undo")).toBe(1);
    expect(requestedHistorySteps("undo that twice")).toBe(2);
    expect(requestedHistorySteps("undo the last 3 changes")).toBe(3);
  });
  it("recognizes clear-room requests only", () => {
    expect(asksToClearRoom("clear the room")).toBe(true);
    expect(asksToClearRoom("please reset my kitchen")).toBe(true);
    expect(asksToClearRoom("clear the countertop clutter")).toBe(false);
    expect(asksToClearRoom("don't clear the room")).toBe(false);
  });
});

describe("QA regressions: cabinet groups and opening placement (eval hard-selective-color, hard-room-and-window)", () => {
  beforeEach(() => clearExecutionCache());

  const island = { ...cabinet("isl-1"), catalogId: "island-unit-72", name: 'Seating Island 72"', category: "island_cabinet", position: { x: 48, y: 0, z: 60 }, dimensions: { width: 72, height: 35, depth: 36 } };

  it("paints every base cabinet and leaves the island and room finish alone", async () => {
    const { ctx, project } = makeRoom([cabinet("b1"), cabinet("b2", { position: { x: 60, y: 0, z: 0 } }), island]);
    const onApplyMaterials = vi.fn();
    (ctx as any).onApplyMaterials = onApplyMaterials;
    const res = await executeToolCall("customize_object", { cabinetTypes: ["base"], finishColor: "#7D8D84" }, { dispatcherContext: ctx, dedupCooldownMs: 0 });
    expect(res.success).toBe(true);
    expect(res.message).toMatch(/Updated 2 base cabinets/);
    expect(project.objects.filter((o: any) => o.category === "base_cabinet").every((o: any) => o.finishColor === "#7D8D84")).toBe(true);
    expect(project.objects.find((o: any) => o.id === "isl-1").finishColor).toBeUndefined();
    expect(onApplyMaterials).not.toHaveBeenCalled();
  });

  it("fails honestly when the group is empty", async () => {
    const { ctx, project } = makeRoom([cabinet("b1")]);
    const res = await executeToolCall("customize_object", { cabinetTypes: ["upper"], finishColor: "#000000" }, { dispatcherContext: ctx, dedupCooldownMs: 0 });
    expect(res.success).toBe(false);
    expect(res.message).toMatch(/no upper cabinets/i);
    expect(project.objects[0].finishColor).toBeUndefined();
  });

  const withOpenings = () => {
    const room = makeRoom([]);
    const onAddOpening = vi.fn((op: any) => room.project.openings.push(op));
    (room.ctx as any).onAddOpening = onAddOpening;
    return { ...room, onAddOpening };
  };

  it("centers a window on the wall", async () => {
    const { ctx, project } = withOpenings();
    const res = await executeToolCall("add_wall_opening", { type: "window", wall: "south", centered: true }, { dispatcherContext: ctx, dedupCooldownMs: 0 });
    expect(res.success).toBe(true);
    expect(project.openings[0].offsetInches + project.openings[0].widthInches / 2).toBe(84);
  });

  it("refuses an explicit spot that overlaps an existing opening instead of moving it", async () => {
    const { ctx, project } = withOpenings();
    await executeToolCall("add_wall_opening", { type: "window", wall: "north", offsetInches: 40 }, { dispatcherContext: ctx, dedupCooldownMs: 0 });
    const res = await executeToolCall("add_wall_opening", { type: "door", wall: "north", offsetInches: 50 }, { dispatcherContext: ctx, dedupCooldownMs: 0 });
    expect(res.success).toBe(false);
    expect(project.openings).toHaveLength(1);
  });

  it("refuses an opening wider than the wall", async () => {
    const { ctx, project } = withOpenings();
    const res = await executeToolCall("add_wall_opening", { type: "window", wall: "east", widthInches: 144 }, { dispatcherContext: ctx, dedupCooldownMs: 0 });
    expect(res.success).toBe(false);
    expect(project.openings).toHaveLength(0);
  });
});
