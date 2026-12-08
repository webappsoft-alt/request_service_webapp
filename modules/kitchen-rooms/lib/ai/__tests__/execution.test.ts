import { describe, it, expect, vi, beforeEach } from "vitest";
import { executeToolCall, clearExecutionCache } from "@/modules/kitchen-rooms/lib/ai/execution/engine";
import { createAgentContextManager } from "@/modules/kitchen-rooms/lib/ai/context/agent-context";
import {
  findPlacedObject,
  resolveCatalogItem,
  type ActionDispatcherContext,
} from "@/modules/kitchen-rooms/lib/ai/action-registry";

function makeMockDispatcher(): { ctx: ActionDispatcherContext; spies: Record<string, any> } {
  const spies = {
    onAddObject: vi.fn(),
    onAddMultipleObjects: vi.fn(),
    onAddOpening: vi.fn(),
    onUpdateObject: vi.fn(),
    onDeleteObject: vi.fn(),
    onUpdateOpening: vi.fn(),
    onDeleteOpening: vi.fn(),
    onUpdateDimensions: vi.fn(),
    onSetAllWalls: vi.fn(),
    onApplyMaterials: vi.fn(),
    onClearRoom: vi.fn(),
    requestDestructiveConfirmation: vi.fn(),
    openCatalogShelf: vi.fn(),
    onSelectTab: vi.fn(),
  };

  const ctx: ActionDispatcherContext = {
    ...spies,
    project: {
      name: "Test Kitchen",
      roomType: "kitchen",
      dimensions: { widthInches: 168, lengthInches: 144, heightInches: 108 },
      objects: [
        {
          id: "obj-cab-1",
          catalogId: "base-standard-36",
          name: 'Base Cabinet 36"',
          category: "base_cabinet",
          position: { x: 24, y: 0, z: 0 },
          rotation: 0,
          dimensions: { width: 36, height: 34.5, depth: 24 },
        },
      ],
      openings: [],
      materials: {},
    },
  };

  return { ctx, spies };
}

describe("Deterministic Execution Engine", () => {
  beforeEach(() => {
    clearExecutionCache();
  });

  it("executes valid tool call, verifies result, and updates context", async () => {
    const { ctx, spies } = makeMockDispatcher();
    const ctxMgr = createAgentContextManager();

    const res = await executeToolCall(
      "show_catalog_shelf",
      { category: "ceiling" },
      { contextManager: ctxMgr, dispatcherContext: ctx, dedupCooldownMs: 0 }
    );

    expect(res.success).toBe(true);
    expect(res.verified).toBe(true);
    expect(spies.openCatalogShelf).toHaveBeenCalledWith("ceiling");
    expect(ctxMgr.getContext().lastAction?.tool).toBe("show_catalog_shelf");
  });

  it("blocks invalid Zod arguments before mutating state", async () => {
    const { ctx, spies } = makeMockDispatcher();
    const res = await executeToolCall(
      "show_catalog_shelf",
      { category: "spaceships" },
      { dispatcherContext: ctx, dedupCooldownMs: 0 }
    );

    expect(res.success).toBe(false);
    expect(res.validationError).toBeDefined();
    expect(spies.openCatalogShelf).not.toHaveBeenCalled();
  });

  it("prevents duplicate execution within cooldown window", async () => {
    const { ctx, spies } = makeMockDispatcher();

    const first = await executeToolCall(
      "add_catalog_object",
      { catalogId: "base-standard-36", wall: "north" },
      { dispatcherContext: ctx, dedupCooldownMs: 5000 }
    );
    const second = await executeToolCall(
      "add_catalog_object",
      { catalogId: "base-standard-36", wall: "north" },
      { dispatcherContext: ctx, dedupCooldownMs: 5000 }
    );

    expect(first.success).toBe(true);
    expect(second.skipped).toBe(true);
    expect(spies.onAddObject).toHaveBeenCalledTimes(1);
  });

  it("allows retry after a failed execution within the dedup cooldown", async () => {
    const { ctx, spies } = makeMockDispatcher();
    ctx.openCatalogShelf = vi.fn(() => {
      throw new Error("Temporary callback failure");
    });

    const first = await executeToolCall(
      "show_catalog_shelf",
      { category: "ceiling" },
      { dispatcherContext: ctx, dedupCooldownMs: 5000 }
    );

    ctx.openCatalogShelf = spies.openCatalogShelf;
    const retry = await executeToolCall(
      "show_catalog_shelf",
      { category: "ceiling" },
      { dispatcherContext: ctx, dedupCooldownMs: 5000 }
    );

    expect(first.success).toBe(false);
    expect(retry.success).toBe(true);
    expect(spies.openCatalogShelf).toHaveBeenCalledWith("ceiling");
    expect(spies.openCatalogShelf).toHaveBeenCalledTimes(1);
  });

  it("requires confirmation for destructive clear_room", async () => {
    const { ctx, spies } = makeMockDispatcher();

    const res = await executeToolCall(
      "clear_room",
      { confirmed: false },
      { dispatcherContext: ctx, dedupCooldownMs: 0 }
    );

    expect(res.success).toBe(false);
    expect(res.requiresConfirmation).toBe(true);
    expect(spies.onClearRoom).not.toHaveBeenCalled();
    expect(spies.requestDestructiveConfirmation).toHaveBeenCalledTimes(1);
  });

  it("resolves pronoun 'it' via context manager during tool execution", async () => {
    const { ctx, spies } = makeMockDispatcher();
    const ctxMgr = createAgentContextManager();
    ctxMgr.setLastCreatedObject("obj-cab-1", 'Base Cabinet 36"', "base_cabinet");

    const res = await executeToolCall(
      "move_object",
      { targetName: "it", wall: "south" },
      { contextManager: ctxMgr, dispatcherContext: ctx, dedupCooldownMs: 0 }
    );

    expect(res.success).toBe(true);
    expect(spies.onUpdateObject).toHaveBeenCalledWith(
      "obj-cab-1",
      expect.objectContaining({ rotation: 180 })
    );
  });

  it("preserves active wall design when applying color onto the design", async () => {
    const { ctx, spies } = makeMockDispatcher();
    ctx.project.materials = {
      wallPaint: { id: "wall-brick", name: "Exposed Brick", design: "brick", color: "#991B1B" },
    };

    const res = await executeToolCall(
      "apply_materials_palette",
      { colorHex: "#CCD5C0" },
      { dispatcherContext: ctx, dedupCooldownMs: 0 }
    );

    expect(res.success).toBe(true);
    expect(spies.onApplyMaterials).toHaveBeenCalledWith(
      expect.objectContaining({
        wallPaint: expect.objectContaining({
          design: "brick",
          color: "#CCD5C0",
        }),
      })
    );
  });

  it("resolves individual chairs and dining tables accurately", () => {
    expect(resolveCatalogItem("chair")?.id).toBe("dining-chair-modern");
    expect(resolveCatalogItem("wishbone chair")?.id).toBe("dining-chair-wishbone");
    expect(resolveCatalogItem("bar stool")?.id).toBe("stool-bar-walnut");
    expect(resolveCatalogItem("round table")?.id).toBe("dining-table-round-48");
  });

  it("resolves paintings to wall art even when the cabinet shelf is active", () => {
    expect(resolveCatalogItem("paintings", undefined, "wall_cabinets")?.id).toBe(
      "decor-wall-art-abstract",
    );
    expect(resolveCatalogItem("unknown sculpture", undefined, "wall_cabinets")).toBe(
      undefined,
    );
  });

  it("does not resolve an explicit missing item to an unrelated last object", () => {
    const objects = [
      {
        id: "cab-1",
        name: 'Base Cabinet 36"',
        category: "base_cabinet",
        catalogId: "base-standard-36",
      },
    ];

    expect(findPlacedObject("painting", objects)).toBeUndefined();
    expect(findPlacedObject("it", objects)?.id).toBe("cab-1");
  });

  it("places two paintings symmetrically at eye level on the requested wall", async () => {
    const { ctx, spies } = makeMockDispatcher();
    ctx.project.objects = [];

    const res = await executeToolCall(
      "add_catalog_object",
      {
        catalogId: "decor-wall-art-abstract",
        wall: "south",
        quantity: 2,
        arrangement: "both_sides",
      },
      { dispatcherContext: ctx, dedupCooldownMs: 0 },
    );

    expect(res.success).toBe(true);
    const paintings = spies.onAddMultipleObjects.mock.calls[0][0];
    expect(paintings).toHaveLength(2);
    expect(paintings.map((item: any) => item.catalogId)).toEqual([
      "decor-wall-art-abstract",
      "decor-wall-art-abstract",
    ]);
    expect(paintings.map((item: any) => item.position.y)).toEqual([50, 50]);
    expect(paintings.map((item: any) => item.position.z)).toEqual([142, 142]);
    expect(paintings[0].position.x).toBeLessThan(paintings[1].position.x);
    expect(
      paintings[0].position.x + paintings[1].position.x +
        paintings[0].dimensions.width,
    ).toBe(168);
  });

  it("reports paired wall-art placement as failed when batch placement is unavailable", async () => {
    const { ctx, spies } = makeMockDispatcher();
    ctx.project.objects = [];
    ctx.onAddMultipleObjects = undefined;

    const res = await executeToolCall(
        "add_catalog_object",
        {
          catalogId: "decor-wall-art-abstract",
          wall: "south",
          quantity: 2,
          arrangement: "both_sides",
        },
        { dispatcherContext: ctx, dedupCooldownMs: 0 },
    );

    expect(res.success).toBe(false);
    expect(res.message).toMatch(/batch placement is unavailable/i);
    expect(spies.onAddObject).not.toHaveBeenCalled();
  });

  it("shrinks a cabinet's width but keeps its standard height and depth for a relative scale factor", async () => {
    const { ctx, spies } = makeMockDispatcher();

    const res = await executeToolCall(
      "update_object",
      { targetName: "obj-cab-1", scaleFactor: 0.9 },
      { dispatcherContext: ctx, dedupCooldownMs: 0 },
    );

    expect(res.success).toBe(true);
    expect(spies.onUpdateObject).toHaveBeenCalledWith(
      "obj-cab-1",
      expect.objectContaining({
        dimensions: { width: 32.4, height: 34.5, depth: 24 },
      }),
    );
  });

  it("does not deduplicate distinct resize factors for the same object", async () => {
    const { ctx, spies } = makeMockDispatcher();
    const options = { dispatcherContext: ctx, dedupCooldownMs: 2000 };

    const first = await executeToolCall(
      "update_object",
      { targetName: "obj-cab-1", scaleFactor: 0.9 },
      options,
    );
    const second = await executeToolCall(
      "update_object",
      { targetName: "obj-cab-1", scaleFactor: 0.8 },
      options,
    );

    expect(first.success).toBe(true);
    expect(second.success).toBe(true);
    expect(second.skipped).not.toBe(true);
    expect(spies.onUpdateObject).toHaveBeenCalledTimes(2);
  });

  it.each(["decor-fruit-bowl", "decor-table-flowers"])(
    "places catalog decor %s on the existing dining table",
    async (catalogId) => {
      const { ctx, spies } = makeMockDispatcher();
      ctx.project.objects = [
        {
          id: "table-1",
          catalogId: "dining-table-rect-72",
          name: "Dining Table",
          category: "furniture",
          subcategory: "table",
          position: { x: 24, y: 0, z: 30 },
          rotation: 0,
          dimensions: { width: 72, height: 30, depth: 36 },
        },
      ];

      const res = await executeToolCall(
        "add_catalog_object",
        { catalogId, targetSurface: "table" },
        { dispatcherContext: ctx, dedupCooldownMs: 0 },
      );

      expect(res.success).toBe(true);
      expect(spies.onAddObject).toHaveBeenCalledWith(
        expect.objectContaining({ id: catalogId }),
        { x: 53, y: 30, z: 41, rotation: 0 },
      );
    },
  );

  it("does not claim tabletop placement when no matching surface exists", async () => {
    const { ctx, spies } = makeMockDispatcher();

    const res = await executeToolCall(
      "add_catalog_object",
      { catalogId: "decor-fruit-bowl", targetSurface: "table" },
      { dispatcherContext: ctx, dedupCooldownMs: 0 }
    );

    expect(res.success).toBe(false);
    expect(res.message).toContain("couldn't find an existing table");
    expect(spies.onAddObject).not.toHaveBeenCalled();
  });

  it.each(["decor-fruit-bowl", "decor-table-flowers"])(
    "rejects %s placement on an unsupported or fully occupied surface",
    async (catalogId) => {
      const { ctx, spies } = makeMockDispatcher();
      const table = {
        id: "small-table",
        catalogId: "dining-table-round-48",
        name: "Small Dining Table",
        category: "furniture",
        subcategory: "table",
        position: { x: 20, y: 0, z: 20 },
        rotation: 0,
        dimensions: { width: 14, height: 30, depth: 14 },
      };
      ctx.project.objects = [
        table,
        {
          id: "existing-decor",
          catalogId: "decor-fruit-bowl",
          name: "Existing Decor",
          category: "decor",
          position: { x: 20, y: 30, z: 20 },
          rotation: 0,
          dimensions: { width: 14, height: 10, depth: 14 },
        },
      ];

      const unsupported = await executeToolCall(
        "add_catalog_object",
        { catalogId, targetSurface: "wall" },
        { dispatcherContext: ctx, dedupCooldownMs: 0 },
      );
      const occupied = await executeToolCall(
        "add_catalog_object",
        { catalogId, targetSurface: "table" },
        { dispatcherContext: ctx, dedupCooldownMs: 0 },
      );

      expect(unsupported.success).toBe(false);
      expect(spies.onAddObject).not.toHaveBeenCalled();
      expect(occupied.success).toBe(false);
      expect(occupied.message).toMatch(/enough clear space/i);
    },
  );

  it("replaces a fruit bowl with the catalog flower vase only after deleting the named bowl", async () => {
    const { ctx, spies } = makeMockDispatcher();
    const table = {
      id: "table-1",
      catalogId: "dining-table-rect-72",
      name: "Dining Table",
      category: "furniture",
      subcategory: "table",
      position: { x: 24, y: 0, z: 30 },
      rotation: 0,
      dimensions: { width: 72, height: 30, depth: 36 },
    };
    const bowl = {
      id: "fruit-bowl-1",
      catalogId: "decor-fruit-bowl",
      name: "Fruit Bowl",
      category: "decor",
      position: { x: 53, y: 30, z: 41 },
      rotation: 0,
      dimensions: { width: 14, height: 10, depth: 14 },
    };
    ctx.project.objects = [table, bowl];

    const removed = await executeToolCall(
      "delete_object",
      { targetName: "Fruit Bowl" },
      { dispatcherContext: ctx, dedupCooldownMs: 0 },
    );
    expect(removed.success).toBe(true);
    expect(spies.onDeleteObject).toHaveBeenCalledWith("fruit-bowl-1");

    ctx.project.objects = [table];
    const added = await executeToolCall(
      "add_catalog_object",
      { catalogId: "decor-table-flowers", targetSurface: "table" },
      { dispatcherContext: ctx, dedupCooldownMs: 0 },
    );

    expect(added.success).toBe(true);
    expect(spies.onAddObject).toHaveBeenCalledWith(
      expect.objectContaining({ id: "decor-table-flowers" }),
      { x: 53, y: 30, z: 41, rotation: 0 },
    );
  });

  it.each([
    ["decor-fruit-bowl", 10],
    ["decor-table-flowers", 18],
  ])(
    "resizes and repositions %s without changing its surface elevation",
    async (catalogId, height) => {
      const { ctx, spies } = makeMockDispatcher();
      const name =
        catalogId === "decor-fruit-bowl" ? "Fruit Bowl" : "Flower Vase";
      ctx.project.objects = [
        {
          id: "decor-1",
          catalogId,
          name,
          category: "decor",
          position: { x: 30, y: 30, z: 40 },
          rotation: 0,
          dimensions: { width: 14, height, depth: 14 },
        },
      ];

      const resized = await executeToolCall(
        "update_object",
        { targetName: name, scaleFactor: 0.5 },
        { dispatcherContext: ctx, dedupCooldownMs: 0 },
      );
      const moved = await executeToolCall(
        "move_object",
        { targetName: name, nudgeX: 12, nudgeZ: -6 },
        { dispatcherContext: ctx, dedupCooldownMs: 0 },
      );

      expect(resized.success).toBe(true);
      expect(spies.onUpdateObject).toHaveBeenNthCalledWith(
        1,
        "decor-1",
        { dimensions: { width: 7, height: Math.max(6, height / 2), depth: 7 } },
      );
      expect(moved.success).toBe(true);
      expect(spies.onUpdateObject).toHaveBeenNthCalledWith(
        2,
        "decor-1",
        { position: { x: 42, y: 30, z: 34 } },
      );
    },
  );

  it.each([
    ["decor-fruit-bowl", "Fruit Bowl"],
    ["decor-table-flowers", "Flower Vase"],
  ])(
    "deletes only the named %s and leaves the room unchanged for an unknown target",
    async (catalogId, name) => {
      const { ctx, spies } = makeMockDispatcher();
      ctx.project.objects = [
        {
          id: "decor-1",
          catalogId,
          name,
          category: "decor",
          position: { x: 30, y: 30, z: 40 },
          rotation: 0,
          dimensions: {
            width: 14,
            height: catalogId === "decor-fruit-bowl" ? 10 : 18,
            depth: 14,
          },
        },
      ];

      const removed = await executeToolCall(
        "delete_object",
        { targetName: name },
        { dispatcherContext: ctx, dedupCooldownMs: 0 },
      );
      const missing = await executeToolCall(
        "delete_object",
        { targetName: "unplaced centerpiece" },
        { dispatcherContext: ctx, dedupCooldownMs: 0 },
      );

      expect(removed.success).toBe(true);
      expect(spies.onDeleteObject).toHaveBeenCalledTimes(1);
      expect(spies.onDeleteObject).toHaveBeenCalledWith("decor-1");
      expect(missing.success).toBe(false);
      expect(spies.onDeleteObject).toHaveBeenCalledTimes(1);
    },
  );

  it.each([
    ["decor-fruit-bowl", "Fruit Bowl"],
    ["decor-table-flowers", "Flower Vase"],
  ])(
    "does not resize or move %s when the request is invalid or the target is missing",
    async (catalogId, name) => {
      const { ctx, spies } = makeMockDispatcher();
      ctx.project.objects = [{
        id: "decor-1",
        catalogId,
        name,
        category: "decor",
        position: { x: 30, y: 30, z: 40 },
        rotation: 0,
        dimensions: { width: 14, height: 10, depth: 14 },
      }];

      const invalidResize = await executeToolCall(
        "update_object",
        { targetName: name, scaleFactor: 0.05 },
        { dispatcherContext: ctx, dedupCooldownMs: 0 },
      );
      const missingTarget = await executeToolCall(
        "move_object",
        { targetName: "unplaced centerpiece", nudgeX: 12 },
        { dispatcherContext: ctx, dedupCooldownMs: 0 },
      );

      expect(invalidResize.success).toBe(false);
      expect(missingTarget.success).toBe(false);
      expect(spies.onUpdateObject).not.toHaveBeenCalled();
    },
  );

  it("does not create a centerpiece that is not in the catalog", async () => {
    const { ctx, spies } = makeMockDispatcher();
    const res = await executeToolCall(
      "add_catalog_object",
      { catalogId: "decor-custom-orchid-bowl", targetSurface: "table" },
      { dispatcherContext: ctx, dedupCooldownMs: 0 },
    );

    expect(res.success).toBe(false);
    expect(res.message).toContain("aren't available in the catalog");
    expect(spies.onAddObject).not.toHaveBeenCalled();
  });

  it("blocks unrequested placement when user only asked to show/browse", async () => {
    const { ctx, spies } = makeMockDispatcher();
    const ctxMgr = createAgentContextManager();
    ctxMgr.addUserTurn("show the table");

    const res = await executeToolCall(
      "add_catalog_object",
      { catalogId: "dining-table-round-48" },
      { contextManager: ctxMgr, dispatcherContext: ctx, dedupCooldownMs: 0 }
    );

    expect(res.success).toBe(true);
    expect(spies.onAddObject).not.toHaveBeenCalled();
    expect(spies.openCatalogShelf).toHaveBeenCalledWith("tables");
  });

  it("customizes selected cabinet color and door theme via customize_object", async () => {
    const { ctx, spies } = makeMockDispatcher();
    ctx.selectedObjectId = "obj-cab-1";

    const res = await executeToolCall(
      "customize_object",
      {
        targetName: "selected",
        finishColor: "Midnight Blue",
        doorStyle: "fluted",
        hardwareStyle: "traditional_knob",
        hardwareFinish: "brass",
      },
      { dispatcherContext: ctx, dedupCooldownMs: 0 }
    );

    expect(res.success).toBe(true);
    expect(spies.onUpdateObject).toHaveBeenCalledWith(
      "obj-cab-1",
      expect.objectContaining({
        finishColor: "#1E293B",
        doorStyle: "fluted",
        hardwareStyle: "traditional_knob",
        hardwareFinish: "brass",
      })
    );
  });

  it("updates and deletes existing openings via manage_opening", async () => {
    const { ctx, spies } = makeMockDispatcher();
    ctx.project.openings = [
      { id: "open-1", name: "Window", type: "window", wall: "north", widthInches: 48, heightInches: 42 },
    ];

    const upd = await executeToolCall(
      "manage_opening",
      { action: "update", wall: "north", widthInches: 60 },
      { dispatcherContext: ctx, dedupCooldownMs: 0 }
    );
    expect(upd.success).toBe(true);
    expect(spies.onUpdateOpening).toHaveBeenCalledWith(
      expect.objectContaining({ id: "open-1", widthInches: 60 })
    );

    const del = await executeToolCall(
      "manage_opening",
      { action: "delete", wall: "north", type: "window" },
      { dispatcherContext: ctx, dedupCooldownMs: 0 }
    );
    expect(del.success).toBe(true);
    expect(spies.onDeleteOpening).toHaveBeenCalledWith("open-1");
  });

  it("always places door openings at ground level (sill 0, elevation 0)", async () => {
    const { ctx, spies } = makeMockDispatcher();
    const res = await executeToolCall(
      "add_wall_opening",
      { type: "door", wall: "east", sillHeightInches: 40 },
      { dispatcherContext: ctx, dedupCooldownMs: 0 }
    );
    expect(res.success).toBe(true);
    expect(spies.onAddOpening).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "door",
        wall: "east",
        sillHeightInches: 0,
        elevation: 0,
        heightInches: 84,
        widthInches: 36,
      })
    );
  });

  it("routes cabinet colors and themes browse request to cabinet_finishes shelf", async () => {
    const { ctx, spies } = makeMockDispatcher();
    const ctxMgr = createAgentContextManager();
    ctxMgr.addUserTurn("show cabinet colors and door themes");

    const res = await executeToolCall(
      "add_catalog_object",
      { catalogId: "base-standard-24" },
      { contextManager: ctxMgr, dispatcherContext: ctx, dedupCooldownMs: 0 }
    );

    expect(res.success).toBe(true);
    expect(spies.onAddObject).not.toHaveBeenCalled();
    expect(spies.openCatalogShelf).toHaveBeenCalledWith("cabinet_finishes");
  });

  it("dispatches generate_design_image and apply_generated_image callbacks (including aliases)", async () => {
    const onGenerateDesignImage = vi.fn().mockResolvedValue({
      success: true,
      message: "Generated American Style Ceiling Design.",
    });
    const onApplyGeneratedImage = vi.fn().mockResolvedValue({
      success: true,
      message: "Applied generated ceiling design to 2D & 3D ceiling.",
    });

    const { ctx } = makeMockDispatcher();
    ctx.onGenerateDesignImage = onGenerateDesignImage;
    ctx.onApplyGeneratedImage = onApplyGeneratedImage;

    const genRes = await executeToolCall(
      "create_design_image",
      {
        prompt: "American style recessed coffered ceiling design",
        itemType: "Ceiling",
        title: "American Coffered Ceiling",
      },
      { dispatcherContext: ctx, dedupCooldownMs: 0 }
    );
    expect(genRes.success).toBe(true);
    expect(onGenerateDesignImage).toHaveBeenCalledWith(
      expect.objectContaining({
        prompt: "American style recessed coffered ceiling design",
        itemType: "Ceiling",
        title: "American Coffered Ceiling",
      })
    );

    const applyRes = await executeToolCall(
      "place_generated_image",
      {
        target: "ceiling",
        saveToUploads: true,
      },
      { dispatcherContext: ctx, dedupCooldownMs: 0 }
    );
    expect(applyRes.success).toBe(true);
    expect(onApplyGeneratedImage).toHaveBeenCalledWith(
      expect.objectContaining({
        target: "ceiling",
        saveToUploads: true,
      })
    );
  });
});

