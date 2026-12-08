import { describe, it, expect, vi, beforeEach } from "vitest";
import { isCompoundCommand, parsePlan, executePlan } from "@/modules/kitchen-rooms/lib/ai/orchestration/planner";
import { recognizeIntent } from "@/modules/kitchen-rooms/lib/ai/intent/recognizer";
import { createAgentContextManager } from "@/modules/kitchen-rooms/lib/ai/context/agent-context";
import { clearExecutionCache } from "@/modules/kitchen-rooms/lib/ai/execution/engine";

describe("Multi-Step Planner & Intent Recognizer", () => {
  beforeEach(() => {
    clearExecutionCache();
  });

  it("parses compound command and orders room resize before adding objects", () => {
    const cmd = "Add a refrigerator to north wall and make room 16 by 14 and show flooring";
    expect(isCompoundCommand(cmd)).toBe(true);

    const plan = parsePlan(cmd);
    expect(plan.length).toBe(3);
    expect(plan[0].tool).toBe("create_or_resize_room");
    expect(plan[1].tool).toBe("add_catalog_object");
    expect(plan[2].tool).toBe("show_catalog_shelf");
  });

  it("executes multi-step plan sequentially", async () => {
    const onUpdateDimensions = vi.fn();
    const onAddObject = vi.fn();
    const openCatalogShelf = vi.fn();

    const plan = parsePlan("Make room 12 by 14, add refrigerator on south wall, then show ceiling designs");
    const result = await executePlan(plan, {
      contextManager: createAgentContextManager(),
      dedupCooldownMs: 0,
      dispatcherContext: {
        onUpdateDimensions,
        onAddObject,
        openCatalogShelf,
        project: { dimensions: { widthInches: 168, lengthInches: 144 }, objects: [] },
      },
    });

    expect(result.allSucceeded, JSON.stringify(result.steps)).toBe(true);
    expect(onUpdateDimensions).toHaveBeenCalledTimes(1);
    expect(onAddObject).toHaveBeenCalledTimes(1);
    expect(openCatalogShelf).toHaveBeenCalledWith("ceiling");
  });

  it("resolves pending direction reply via Intent Recognizer", () => {
    const mgr = createAgentContextManager();
    mgr.setPendingOperation("add_catalog_object", { catalogId: "base-standard-36" }, ["wall"]);

    const intent = recognizeIntent("on the east wall", mgr, []);
    expect(intent.type).toBe("tool_plan");
    expect(intent.steps[0].args.wall).toBe("east");
    expect(mgr.getContext().pendingOperation).toBeNull();
  });

  it("resolves follow-up object resize via pronoun", () => {
    const mgr = createAgentContextManager();
    const placed = [{ id: "cab-1", name: 'Base Cabinet 36"', category: "base_cabinet" }];
    mgr.setLastModifiedObject("cab-1", 'Base Cabinet 36"', "base_cabinet");

    const intent = recognizeIntent("make it 30 inches", mgr, placed);
    expect(intent.type).toBe("tool_plan");
    expect(intent.steps[0].tool).toBe("update_object");
    expect(intent.steps[0].args).toEqual({ targetName: "cab-1", widthInches: 30 });
  });

  it("recognizes shelf ordinal selection when ceiling shelf is active", () => {
    const mgr = createAgentContextManager();
    const intent = recognizeIntent("select option 2", mgr, [], "ceiling");
    expect(intent.type).toBe("tool_plan");
    expect(intent.steps[0].tool).toBe("apply_materials_palette");
    expect(intent.steps[0].args.ceilingDesign).toBe("coffered_beams");
  });

  it("recognizes studio tab navigation commands", () => {
    const mgr = createAgentContextManager();
    const intent = recognizeIntent("go to quotes", mgr, []);
    expect(intent.type).toBe("tool_plan");
    expect(intent.steps[0].tool).toBe("navigate_studio_tab");
    expect(intent.steps[0].args.tab).toBe("quotes");
  });

  it("recognizes 3D center, corner, side, and perspective height commands", () => {
    const mgr = createAgentContextManager();

    const centerIntent = recognizeIntent("move in the room at the center", mgr, []);
    expect(centerIntent.type).toBe("tool_plan");
    expect(centerIntent.steps[0].tool).toBe("set_3d_camera");
    expect(centerIntent.steps[0].args.position).toBe("center");
    expect(centerIntent.steps[0].args.vantage).toBe("inside");

    const cornerIntent = recognizeIntent("view from the north east corner", mgr, []);
    expect(cornerIntent.type).toBe("tool_plan");
    expect(cornerIntent.steps[0].args.position).toBe("north_east");

    const sideIntent = recognizeIntent("view from the south side", mgr, []);
    expect(sideIntent.type).toBe("tool_plan");
    expect(sideIntent.steps[0].args.position).toBe("south");

    const heightIntent = recognizeIntent("adjust perspective height to 6 feet", mgr, []);
    expect(heightIntent.type).toBe("tool_plan");
    expect(heightIntent.steps[0].args.heightFeet).toBe(6);
  });

  it("filters chairs, wall designs, and wall colors precisely without bundling", () => {
    const mgr = createAgentContextManager();

    const chairsIntent = recognizeIntent("show chairs", mgr, []);
    expect(chairsIntent.type).toBe("tool_plan");
    expect(chairsIntent.steps[0].tool).toBe("show_catalog_shelf");
    expect(chairsIntent.steps[0].args.category).toBe("chairs");

    const wallDesignsIntent = recognizeIntent("show wall designs", mgr, []);
    expect(wallDesignsIntent.steps[0].args.category).toBe("wall_designs");

    const wallColorsIntent = recognizeIntent("show wall colors", mgr, []);
    expect(wallColorsIntent.steps[0].args.category).toBe("wall_colors");

    const colorOnDesignIntent = recognizeIntent("apply sage green color on the design", mgr, []);
    expect(colorOnDesignIntent.type).toBe("tool_plan");
    expect(colorOnDesignIntent.steps[0].tool).toBe("apply_materials_palette");
    expect(colorOnDesignIntent.steps[0].args.colorHex).toBe("#CCD5C0");
  });

  it("recognizes tabletop decor placement with a specific catalog item and surface", () => {
    const mgr = createAgentContextManager();

    const fruitBowl = recognizeIntent("Add a fruit bowl on the table", mgr, []);
    expect(fruitBowl.type).toBe("tool_plan");
    expect(fruitBowl.steps[0]).toMatchObject({
      tool: "add_catalog_object",
      args: { catalogId: "decor-fruit-bowl", targetSurface: "table" },
    });

    const flowers = recognizeIntent("Put flowers on the island", mgr, []);
    expect(flowers.steps[0]?.args).toMatchObject({
      catalogId: "decor-table-flowers",
      targetSurface: "island",
    });
  });

  it("recognizes plural wall-art placement on both sides and relative resizing", () => {
    const mgr = createAgentContextManager();
    const objects = [
      { id: "art-1", name: 'Canvas Art 36"', category: "decor" },
    ];
    mgr.setSelectedObject("art-1", 'Canvas Art 36"');

    const wallArt = recognizeIntent(
      "Hang paintings on the south wall on both sides",
      mgr,
      objects,
    );
    expect(wallArt.steps[0]).toMatchObject({
      tool: "add_catalog_object",
      args: {
        catalogId: "decor-wall-art-abstract",
        wall: "south",
        quantity: 2,
        arrangement: "both_sides",
      },
    });

    const resize = recognizeIntent("Reduce a small in the size", mgr, objects);
    expect(resize.steps[0]).toMatchObject({
      tool: "update_object",
      args: { targetName: "art-1", scaleFactor: 0.9 },
    });
  });
});

