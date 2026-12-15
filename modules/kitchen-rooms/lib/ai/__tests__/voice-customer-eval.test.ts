import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  isWhisperHallucination,
  normalizeArchitecturalTranscript,
} from "@/modules/kitchen-rooms/lib/voice/transcript-normalizer";
import { recognizeIntent } from "@/modules/kitchen-rooms/lib/ai/intent/recognizer";
import { voiceToolNotAuthorized } from "@/modules/kitchen-rooms/lib/ai/turn-guards";
import { parsePlan } from "@/modules/kitchen-rooms/lib/ai/orchestration/planner";
import { executeToolCall, clearExecutionCache } from "@/modules/kitchen-rooms/lib/ai/execution/engine";
import { createAgentContextManager } from "@/modules/kitchen-rooms/lib/ai/context/agent-context";
import { getLumaChatTools, getLumaRealtimeTools } from "@/modules/kitchen-rooms/lib/ai/tools/definitions";
import {
  findExplicitWallInText,
  isExplicitDiningSetRequest,
  isStandaloneTableRequest,
  resolveCatalogItem,
  type ActionDispatcherContext,
} from "@/modules/kitchen-rooms/lib/ai/action-registry";

function makeCustomerVoiceDispatcher(activeTemplateId?: string) {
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
    onApplyLayout: vi.fn(),
    onApplyTemplate: vi.fn(),
    onSetViewMode: vi.fn(),
    onToggleCeiling: vi.fn(),
    onCameraPreset: vi.fn(),
    requestDestructiveConfirmation: vi.fn(),
    openCatalogShelf: vi.fn(),
    onSelectTab: vi.fn(),
  };

  const ctx: ActionDispatcherContext = {
    ...spies,
    activeTemplateId,
    project: {
      name: "Customer Voice Test Room",
      roomType: "kitchen",
      dimensions: { widthInches: 168, lengthInches: 144, heightInches: 108 },
      objects: [],
      openings: [],
      materials: {},
    },
  };

  return { ctx, spies };
}

describe("Customer Voice Mode End-to-End Evaluation", () => {
  beforeEach(() => {
    clearExecutionCache();
  });

  describe("1. Silence & Background Noise Hallucination Guard", () => {
    it("rejects known Whisper silence/outro hallucinations", () => {
      const hallucinations = [
        "Bye.",
        "Bye!",
        "To be continued!",
        "Tell me you're not.",
        "Thank you for watching.",
        "Thanks for watching!",
        "You",
        "[Music]",
        "(Silence)",
        "Subtitles by Amara.org",
        "",
        "   ",
        "Hmm.",
      ];
      for (const sample of hallucinations) {
        expect(isWhisperHallucination(sample)).toBe(true);
        expect(normalizeArchitecturalTranscript(sample)).toBe("");
      }
      expect(isWhisperHallucination("Thank you")).toBe(false);
      expect(isWhisperHallucination("Thanks")).toBe(false);
    });

    it("preserves real customer design commands", () => {
      const realCommands = [
        "show me room design",
        "add this template",
        "European kitchen",
        "add four walls",
        "move me inside the room",
        "turn off ceiling",
      ];
      for (const cmd of realCommands) {
        expect(isWhisperHallucination(cmd)).toBe(false);
        expect(normalizeArchitecturalTranscript(cmd).length).toBeGreaterThan(2);
      }
    });
  });

  describe("Window-side wall art and table seating", () => {
    const projectObjects = [
      {
        id: "dining-table",
        catalogId: "dining-table-rect-72",
        name: 'Dining Table 72" × 30"',
        category: "furniture",
        subcategory: "table",
        position: { x: 60, y: 0, z: 66 },
        rotation: 0,
        dimensions: { width: 72, height: 30, depth: 30 },
      },
      {
        id: "misplaced-chair",
        catalogId: "dining-chair-modern",
        name: "American Upholstered Dining Chair",
        category: "furniture",
        subcategory: "chair",
        position: { x: 62, y: 30, z: 68 },
        rotation: 0,
        dimensions: { width: 20, height: 33, depth: 20 },
      },
      {
        id: "south-wall-art",
        catalogId: "decor-wall-art-abstract",
        name: "Abstract Wall Art",
        category: "decor",
        position: { x: 66, y: 60, z: 166 },
        rotation: 180,
        dimensions: { width: 36, height: 48, depth: 2 },
      },
    ];

    function setProjectObjects(
      objects: typeof projectObjects,
      windows = true,
    ) {
      const { ctx } = makeCustomerVoiceDispatcher();
      ctx.project!.dimensions = {
        widthInches: 192,
        lengthInches: 168,
        heightInches: 108,
      };
      ctx.project!.objects = objects;
      ctx.project!.openings = windows
        ? [
            {
              id: "south-window",
              name: "South Window",
              type: "window",
              wall: "south",
              offsetInches: 60,
              widthInches: 72,
              heightInches: 52,
              sillHeightInches: 34,
            },
          ]
        : [];
      return ctx;
    }

    it("recognizes varied requests to move existing art beside a window", () => {
      const painting = {
        id: "painting-1",
        name: "Abstract Wall Art",
        category: "decor",
      };
      for (const utterance of [
        "Move the painting beside the window",
        "Set the painting to the side of the window",
        "Put the artwork next to the window",
        "Move the framed art beside the south window",
      ]) {
        const intent = recognizeIntent(
          utterance,
          createAgentContextManager(),
          [painting],
        );
        expect(intent.steps[0], utterance).toMatchObject({
          tool: "move_object",
          args: { targetName: painting.id, besideWindow: true },
        });
      }
    });

    it("moves wall art beside the south window without changing its elevation", async () => {
      const ctx = setProjectObjects([projectObjects[0], projectObjects[2]]);
      const onUpdateObject = vi.fn();
      ctx.onUpdateObject = onUpdateObject;
      const result = await executeToolCall(
        "move_object",
        { targetName: "south-wall-art", besideWindow: true },
        { dispatcherContext: ctx, dedupCooldownMs: 0 },
      );

      expect(result.success).toBe(true);
      expect(onUpdateObject).toHaveBeenCalledWith(
        "south-wall-art",
        expect.objectContaining({
          position: { x: 20, y: 60, z: 166 },
          rotation: 180,
        }),
      );
    });

    it("fails closed when no clear space exists on either side of the window", async () => {
      const blockers = [
        {
          id: "left-blocker",
          catalogId: "decor-wall-art-abstract",
          name: "Left Wall Art",
          category: "decor",
          position: { x: 0, y: 50, z: 166 },
          rotation: 180,
          dimensions: { width: 60, height: 48, depth: 2 },
        },
        {
          id: "right-blocker",
          catalogId: "decor-wall-art-abstract",
          name: "Right Wall Art",
          category: "decor",
          position: { x: 136, y: 50, z: 166 },
          rotation: 180,
          dimensions: { width: 56, height: 48, depth: 2 },
        },
      ];
      const ctx = setProjectObjects([projectObjects[2], ...blockers]);
      const onUpdateObject = vi.fn();
      ctx.onUpdateObject = onUpdateObject;
      const result = await executeToolCall(
        "move_object",
        { targetName: "south-wall-art", besideWindow: true },
        { dispatcherContext: ctx, dedupCooldownMs: 0 },
      );

      expect(result.success).toBe(false);
      expect(result.message).toContain("room was left unchanged");
      expect(onUpdateObject).not.toHaveBeenCalled();
    });

    it("adds single wall art beside, not over, a window opening", async () => {
      const ctx = setProjectObjects([]);
      const { onAddObject } = makeCustomerVoiceDispatcher().spies;
      ctx.onAddObject = onAddObject;
      const result = await executeToolCall(
        "add_catalog_object",
        {
          catalogId: "decor-wall-art-abstract",
          besideWindow: true,
          wall: "south",
        },
        { dispatcherContext: ctx, dedupCooldownMs: 0 },
      );

      expect(result.success).toBe(true);
      expect(onAddObject).toHaveBeenCalledWith(
        expect.objectContaining({ id: "decor-wall-art-abstract" }),
        { x: 20, y: 50, z: 166, rotation: 180 },
      );
    });

    it("repositions the tabletop chair and adds the remaining catalog seats", async () => {
      const ctx = setProjectObjects(projectObjects.slice(0, 2), false);
      const onUpdateObject = vi.fn();
      const onAddMultipleObjects = vi.fn();
      ctx.onUpdateObject = onUpdateObject;
      ctx.onAddMultipleObjects = onAddMultipleObjects;
      const result = await executeToolCall(
        "arrange_table_seating",
        { tableTarget: "dining-table" },
        { dispatcherContext: ctx, dedupCooldownMs: 0 },
      );

      expect(result.success).toBe(true);
      expect(onUpdateObject).toHaveBeenCalledWith(
        "misplaced-chair",
        expect.objectContaining({
          position: { x: 62, y: 0, z: 42 },
          rotation: 0,
        }),
      );
      expect(onAddMultipleObjects).toHaveBeenCalledTimes(1);
      const additions = onAddMultipleObjects.mock.calls[0][0];
      expect(additions).toHaveLength(5);
      expect(additions.every((chair: any) => chair.subcategory === "chair")).toBe(
        true,
      );
      expect(
        additions.some(
          (chair: any) =>
            chair.position.x < 60 + 72 &&
            chair.position.x + chair.dimensions.width > 60 &&
            chair.position.z < 66 + 30 &&
            chair.position.z + chair.dimensions.depth > 66,
        ),
      ).toBe(false);
    });

    it("recognizes paraphrases and explicit chair counts around an existing table", () => {
      const table = {
        id: "dining-table",
        name: "Dining Table",
        category: "furniture",
      };
      const requests = [
        ["Add chairs around the dining table.", undefined],
        ["Could you arrange four seats on both sides of the table?", 4],
      ] as const;
      for (const [utterance, quantity] of requests) {
        const intent = recognizeIntent(
          utterance,
          createAgentContextManager(),
          [table],
        );
        expect(intent.steps[0], utterance).toMatchObject({
          tool: "arrange_table_seating",
          args: { tableTarget: table.id },
        });
        if (quantity) {
          expect(intent.steps[0].args.quantity).toBe(quantity);
        }
      }
    });

    it("does not partially arrange seating if a planned chair space is blocked", async () => {
      const blocker = {
        id: "floor-blocker",
        catalogId: "base-standard-24",
        name: "Floor Blocker",
        category: "base_cabinet",
        position: { x: 62, y: 0, z: 42 },
        rotation: 0,
        dimensions: { width: 20, height: 34, depth: 20 },
      };
      const ctx = setProjectObjects(
        [...projectObjects.slice(0, 2), blocker],
        false,
      );
      const onUpdateObject = vi.fn();
      const onAddMultipleObjects = vi.fn();
      ctx.onUpdateObject = onUpdateObject;
      ctx.onAddMultipleObjects = onAddMultipleObjects;
      const result = await executeToolCall(
        "arrange_table_seating",
        { tableTarget: "dining-table" },
        { dispatcherContext: ctx, dedupCooldownMs: 0 },
      );

      expect(result.success).toBe(false);
      expect(result.message).toContain("room was left unchanged");
      expect(onUpdateObject).not.toHaveBeenCalled();
      expect(onAddMultipleObjects).not.toHaveBeenCalled();
    });

    it("uses the user's window-side request instead of conflicting model coordinates", async () => {
      const ctx = setProjectObjects([projectObjects[0], projectObjects[2]]);
      const onUpdateObject = vi.fn();
      ctx.onUpdateObject = onUpdateObject;
      const manager = createAgentContextManager();
      manager.addUserTurn("Move the framed art beside the south window");
      const result = await executeToolCall(
        "update_object",
        { targetName: "dining-table", elevationY: 90, nudgeX: 20 },
        {
          contextManager: manager,
          dispatcherContext: ctx,
          dedupCooldownMs: 0,
        },
      );

      expect(result.success).toBe(true);
      expect(onUpdateObject).toHaveBeenCalledWith(
        "south-wall-art",
        expect.objectContaining({
          position: { x: 20, y: 60, z: 166 },
          rotation: 180,
        }),
      );
    });

    it("uses the user's seating request instead of a conflicting tabletop add", async () => {
      const ctx = setProjectObjects(projectObjects.slice(0, 2), false);
      const onUpdateObject = vi.fn();
      const onAddMultipleObjects = vi.fn();
      ctx.onUpdateObject = onUpdateObject;
      ctx.onAddMultipleObjects = onAddMultipleObjects;
      const manager = createAgentContextManager();
      manager.addUserTurn("Add the chairs around the sides of the table");
      const result = await executeToolCall(
        "add_catalog_object",
        { catalogId: "dining-chair-modern", targetSurface: "table" },
        {
          contextManager: manager,
          dispatcherContext: ctx,
          dedupCooldownMs: 0,
        },
      );

      expect(result.success).toBe(true);
      expect(onAddMultipleObjects).toHaveBeenCalledTimes(1);
      expect(onAddMultipleObjects.mock.calls[0][0]).toHaveLength(5);
      expect(onUpdateObject).toHaveBeenCalledWith(
        "misplaced-chair",
        expect.objectContaining({
          position: { x: 62, y: 0, z: 42 },
          rotation: 0,
        }),
      );
    });

    it("does not guess when no unique existing table can be selected", async () => {
      const ctx = setProjectObjects([], false);
      const onAddMultipleObjects = vi.fn();
      ctx.onAddMultipleObjects = onAddMultipleObjects;
      const result = await executeToolCall(
        "arrange_table_seating",
        {},
        { dispatcherContext: ctx, dedupCooldownMs: 0 },
      );

      expect(result.success).toBe(false);
      expect(result.message).toContain("existing table");
      expect(onAddMultipleObjects).not.toHaveBeenCalled();
    });
  });

  describe("2. Real Customer Phonetic / Accent STT Corrections", () => {
    it("normalizes noisy architectural phrases accurately", () => {
      expect(normalizeArchitecturalTranscript("show me slave wood").toLowerCase()).toContain("vertical slat wood");
      expect(normalizeArchitecturalTranscript("show me celling design").toLowerCase()).toContain("ceiling");
      expect(normalizeArchitecturalTranscript("show me run design")).toBe("show me run design");
      expect(normalizeArchitecturalTranscript("show me the world designs")).toBe("show me the world designs");
      expect(normalizeArchitecturalTranscript("add thirty six base cabnit").toLowerCase()).toContain("36 base cabinet");
    });

    it("does not choose a catalog category for an ambiguous 'world designs' transcript", () => {
      const transcript = normalizeArchitecturalTranscript("show me the world designs");
      const intent = recognizeIntent(transcript, createAgentContextManager(), []);

      expect(intent.steps).toHaveLength(0);
      // Browsing is read-only; which shelf to open is the model's decision.
      expect(
        voiceToolNotAuthorized("show_catalog_shelf", transcript, {
          category: "wall_designs",
        }),
      ).toBeNull();
    });

    it("does not rewrite the preposition 'in' as an inch measurement", () => {
      expect(
        normalizeArchitecturalTranscript(
          "Add a table without chairs in the center of the room.",
        ),
      ).toBe("Add a table without chairs in the center of the room.");
      expect(normalizeArchitecturalTranscript("resize it to 24 in")).toBe(
        "resize it to 24 inches",
      );
    });
  });

  describe("3. Accurate Shelf Browsing (Room Design vs Doors vs Flooring)", () => {
    it("routes 'show me room design' to templates shelf, NEVER doors or flooring", async () => {
      const mgr = createAgentContextManager();
      const clean = normalizeArchitecturalTranscript("show me room design");
      const intent = recognizeIntent(clean, mgr, []);
      expect(intent.type).toBe("tool_plan");
      expect(intent.steps?.[0]?.tool).toBe("show_catalog_shelf");
      expect(intent.steps?.[0]?.args?.category).toBe("templates");

      const { ctx, spies } = makeCustomerVoiceDispatcher();
      await executeToolCall(
        intent.steps![0].tool,
        intent.steps![0].args,
        { contextManager: mgr, dispatcherContext: ctx },
      );
      expect(spies.openCatalogShelf).toHaveBeenCalledWith("templates");
    });

    describe("Catalog-only behavior and varied customer phrasing", () => {
      it("routes different ways of asking for more options to existing catalog shelves", () => {
        const cases = [
          ["show me more refrigerator designs", "appliances"],
          ["can I see other fridge options?", "appliances"],
          ["give me different chairs", "chairs"],
          ["I want another table design", "tables"],
          ["show me more upper cabinet styles", "wall_cabinets"],
          ["show me more countertop designs", "countertops"],
          ["can I see other wall textures?", "wall_designs"],
          ["show me different cabinet colors", "cabinet_colors"],
          ["find more door options", "doors"],
          ["show me more decor", "decor"],
          ["show other kitchen room designs", "kitchen_templates"],
          ["show different options", "countertops", "countertops"],
        ] as const;

        for (const [utterance, expectedCategory, activeShelf] of cases) {
          const intent = recognizeIntent(
            utterance,
            createAgentContextManager(),
            [],
            activeShelf,
          );
          expect(intent.type, utterance).toBe("tool_plan");
          expect(intent.steps[0], utterance).toMatchObject({
            tool: "show_catalog_shelf",
            args: { category: expectedCategory },
          });
        }
      });

      it("maps varied spoken requests for the same tabletop decor to the same catalog item", () => {
        const utterances = [
          "add a fruit bowl to the dining table",
          "could you place a fruit bowl on the table",
          "set the fruit ball onto the table",
        ];

        for (const utterance of utterances) {
          const intent = recognizeIntent(
            normalizeArchitecturalTranscript(utterance),
            createAgentContextManager(),
            [],
          );
          expect(intent.steps[0], utterance).toMatchObject({
            tool: "add_catalog_object",
            args: { catalogId: "decor-fruit-bowl", targetSurface: "table" },
          });
        }
      });

      it("maps different requests for paired wall art to the requested wall and quantity", () => {
        const utterances = [
          "hang paintings on the south wall on both sides",
          "put a pair of pictures on the south wall",
          "add two canvases either side of the south wall",
        ];

        for (const utterance of utterances) {
          const intent = recognizeIntent(
            utterance,
            createAgentContextManager(),
            [],
          );
          expect(intent.steps[0], utterance).toMatchObject({
            tool: "add_catalog_object",
            args: {
              catalogId: "decor-wall-art-abstract",
              wall: "south",
              quantity: 2,
              arrangement: "both_sides",
            },
          });
        }
      });

      it("maps relative resize phrasing to the selected item without changing unrelated objects", () => {
        const mgr = createAgentContextManager();
        const selected = {
          id: "art-1",
          name: "Canvas Art",
          category: "decor",
        };
        mgr.setSelectedObject(selected.id, selected.name);

        for (const utterance of [
          "make it smaller",
          "shrink it a little",
          "reduce the size of that painting by 25%",
        ]) {
          const intent = recognizeIntent(utterance, mgr, [selected]);
          expect(intent.steps[0], utterance).toMatchObject({
            tool: "update_object",
            args: {
              targetName: selected.id,
              scaleFactor: utterance.includes("25%") ? 0.75 : 0.9,
            },
          });
        }
      });

      it("interprets table-only requests as a single centered table, not a dining set", async () => {
        const utterances = [
          "Add a table without chairs in the center of the room.",
          "Add a table with no chairs in the center of the room.",
          "Put a table in the middle of the room, no chairs.",
          "Put a table in the center; don't add chairs.",
          "Please place just a table at the center.",
          "Can you put a simple table exactly in the middle of the room, please?",
        ];

        for (const utterance of utterances) {
          expect(isExplicitDiningSetRequest(utterance), utterance).toBe(false);
          expect(resolveCatalogItem(utterance)?.id, utterance).toBe(
            "dining-table-rect-72",
          );
          const intent = recognizeIntent(
            normalizeArchitecturalTranscript(utterance),
            createAgentContextManager(),
            [],
          );
          expect(intent.reason, utterance).toBe("place_standalone_table");
          expect(intent.steps[0], utterance).toMatchObject({
            tool: "add_catalog_object",
            args: {
              catalogId: "dining-table-rect-72",
              placement: "center",
            },
          });
        }

        const mgr = createAgentContextManager();
        mgr.addUserTurn(utterances[0]);
        const { ctx, spies } = makeCustomerVoiceDispatcher();
        const result = await executeToolCall(
          "add_catalog_object",
          { catalogId: "dining-set-rect-6", wall: "north" },
          { contextManager: mgr, dispatcherContext: ctx },
        );

        expect(result.success).toBe(true);
        expect(spies.onAddObject).toHaveBeenCalledWith(
          expect.objectContaining({ id: "dining-table-rect-72" }),
          { x: 48, y: 0, z: 54, rotation: 0 },
        );
        expect(spies.onAddMultipleObjects).not.toHaveBeenCalled();
        expect(resolveCatalogItem("Add a dining table with chairs")?.id).toBe(
          "dining-set-rect-6",
        );
      });

      it("resolves every standalone table style to the matching centered catalog item", async () => {
        const styleRequests = [
          ["Add a rectangular walnut table at the center.", "dining-table-rect-72"],
          ["Place a round table in the middle of the room.", "dining-table-round-48"],
          ["Put a farmhouse trestle table in the center.", "dining-table-farmhouse-84"],
          ["Add an oval table in the center of the room.", "dining-table-oval-72"],
          ["Set a glass table at the room center.", "dining-table-glass-60"],
          ["Place a bistro table in the center.", "dining-table-bistro-36"],
          ["Put a live-edge table in the center of the room.", "dining-table-live-edge-84"],
        ] as const;

        for (const [utterance, expectedId] of styleRequests) {
          const item = resolveCatalogItem(utterance);
          expect(item?.id, utterance).toBe(expectedId);
          expect(item?.subcategory, utterance).toBe("table");

          const intent = recognizeIntent(
            utterance,
            createAgentContextManager(),
            [],
          );
          expect(intent.reason, utterance).toBe("place_standalone_table");
          expect(intent.steps[0]?.args).toMatchObject({
            catalogId: expectedId,
            placement: "center",
          });

          const mgr = createAgentContextManager();
          mgr.addUserTurn(utterance);
          const { ctx, spies } = makeCustomerVoiceDispatcher();
          const result = await executeToolCall(
            "add_catalog_object",
            { catalogId: "dining-set-rect-6", wall: "north" },
            { contextManager: mgr, dispatcherContext: ctx },
          );

          expect(result.success, result.message).toBe(true);
          expect(spies.onAddObject).toHaveBeenCalledWith(
            expect.objectContaining({ id: expectedId }),
            {
              x: Math.round((168 - item!.defaultDimensions.width) / 2),
              y: 0,
              z: Math.round((144 - item!.defaultDimensions.depth) / 2),
              rotation: 0,
            },
          );
          expect(spies.onAddMultipleObjects).not.toHaveBeenCalled();
        }
      });

      it("preserves explicit cardinal and alias wall placements for standalone tables", async () => {
        const wallRequests = [
          ["Place a round table against the north wall.", "north"],
          ["Put an oval table along the south wall.", "south"],
          ["Add a farmhouse table on the east wall.", "east"],
          ["Set a glass table by the west wall.", "west"],
          ["Please put a bistro table by the left side.", "west"],
          ["Place a live-edge table against the right side.", "east"],
        ] as const;

        for (const [utterance, expectedWall] of wallRequests) {
          expect(findExplicitWallInText(utterance), utterance).toBe(expectedWall);
          const intent = recognizeIntent(
            utterance,
            createAgentContextManager(),
            [],
          );
          expect(intent.steps[0]?.args, utterance).toMatchObject({
            wall: expectedWall,
          });
          expect(intent.steps[0]?.args).not.toHaveProperty("placement");

          const mgr = createAgentContextManager();
          mgr.addUserTurn(utterance);
          const { ctx, spies } = makeCustomerVoiceDispatcher();
          const result = await executeToolCall(
            "add_catalog_object",
            {
              catalogId: "dining-set-rect-6",
              wall: "north",
              placement: "center",
            },
            { contextManager: mgr, dispatcherContext: ctx },
          );

          expect(result.success, result.message).toBe(true);
          // Tables on a side are laid out deterministically (orientation +
          // chair clearance) and added atomically, never flush to the wall.
          expect(spies.onAddObject).not.toHaveBeenCalled();
          expect(spies.onAddMultipleObjects).toHaveBeenCalledTimes(1);
          const [placedTable] = spies.onAddMultipleObjects.mock.calls[0][0];
          expect(placedTable.catalogId).toBe(resolveCatalogItem(utterance)?.id);
          const rotated = placedTable.rotation === 90 || placedTable.rotation === 270;
          const spanX = rotated ? placedTable.dimensions.depth : placedTable.dimensions.width;
          const spanZ = rotated ? placedTable.dimensions.width : placedTable.dimensions.depth;
          if (spanX !== spanZ) {
            const alongZ = expectedWall === "east" || expectedWall === "west";
            expect(alongZ ? spanZ > spanX : spanX > spanZ, utterance).toBe(true);
          }
          const room = ctx.project.dimensions;
          const gapToWall =
            expectedWall === "north"
              ? placedTable.position.z
              : expectedWall === "south"
              ? room.lengthInches - (placedTable.position.z + spanZ)
              : expectedWall === "west"
              ? placedTable.position.x
              : room.widthInches - (placedTable.position.x + spanX);
          expect(gapToWall, utterance).toBeGreaterThanOrEqual(20);
        }
      });

      it("does not guess or execute unsupported, conflicting, or unavailable table requests", async () => {
        const invalidRequests = [
          "Add a unicorn table in the center.",
          "Put a round oval table in the center.",
          "Add a 90-inch table in the center.",
          "Add tables in the center.",
        ];

        for (const utterance of invalidRequests) {
          expect(isStandaloneTableRequest(utterance), utterance).toBe(true);
          expect(resolveCatalogItem(utterance), utterance).toBeUndefined();

          const intent = recognizeIntent(
            utterance,
            createAgentContextManager(),
            [],
          );
          expect(intent.type, utterance).toBe("fallback_ai");
          expect(intent.steps, utterance).toEqual([]);

          const mgr = createAgentContextManager();
          mgr.addUserTurn(utterance);
          const { ctx, spies } = makeCustomerVoiceDispatcher();
          const result = await executeToolCall(
            "add_catalog_object",
            { catalogId: "dining-table-rect-72", wall: "north" },
            { contextManager: mgr, dispatcherContext: ctx },
          );

          expect(result.success, result.message).toBe(false);
          expect(result.message).toMatch(/left the room unchanged/i);
          expect(spies.onAddObject).not.toHaveBeenCalled();
          expect(spies.onAddMultipleObjects).not.toHaveBeenCalled();
        }
      });

      it("does not claim success or fall back to a wall when the requested center is occupied", async () => {
        const mgr = createAgentContextManager();
        mgr.addUserTurn("Add a table without chairs in the center of the room.");
        const { ctx, spies } = makeCustomerVoiceDispatcher();
        ctx.project!.objects = [
          {
            id: "center-obstacle",
            position: { x: 45, y: 0, z: 50 },
            rotation: 0,
            dimensions: { width: 80, height: 30, depth: 50 },
          },
        ];

        const result = await executeToolCall(
          "add_catalog_object",
          { catalogId: "dining-set-rect-6", wall: "north" },
          { contextManager: mgr, dispatcherContext: ctx },
        );

        expect(result.success, result.message).toBe(false);
        expect(result.message).toMatch(/center of the room is occupied/i);
        expect(spies.onAddObject).not.toHaveBeenCalled();
        expect(spies.onAddMultipleObjects).not.toHaveBeenCalled();
      });

      it("preserves dining-set behavior when the user explicitly asks for chairs", async () => {
        const request = "Add a dining set with chairs";
        const set = resolveCatalogItem(request);
        expect(set?.id).toBe("dining-set-rect-6");

        const mgr = createAgentContextManager();
        mgr.addUserTurn(request);
        const { ctx, spies } = makeCustomerVoiceDispatcher();
        const result = await executeToolCall(
          "add_catalog_object",
          { catalogId: "dining-set-rect-6" },
          { contextManager: mgr, dispatcherContext: ctx },
        );

        expect(result.success).toBe(true);
        expect(spies.onAddObject).toHaveBeenCalledWith(
          expect.objectContaining({ id: "dining-set-rect-6" }),
          expect.any(Object),
        );
        expect(spies.onAddMultipleObjects).not.toHaveBeenCalled();
      });

      it("resolves spoken refrigerator requests to the actual catalog entry", async () => {
        const mgr = createAgentContextManager();
        const plan = parsePlan("Add refrigerator to south wall");
        expect(plan[0]?.args.catalogId).toBe("appliance-fridge-36");

        const { ctx, spies } = makeCustomerVoiceDispatcher();
        const result = await executeToolCall(plan[0].tool, plan[0].args, {
          contextManager: mgr,
          dispatcherContext: ctx,
        });

        expect(result.success).toBe(true);
        expect(spies.onAddObject.mock.calls[0][0].id).toBe("appliance-fridge-36");
      });

      it("does not offer any product-generation tool to realtime or chat models", () => {
        const realtimeTools = getLumaRealtimeTools().map((tool) => tool.name);
        const chatTools = getLumaChatTools().map((tool) => tool.function.name);

        expect(getLumaChatTools().map((tool) => tool.function)).toEqual(
          getLumaRealtimeTools().map(({ name, description, parameters }) => ({
            name,
            description,
            parameters,
          })),
        );
        expect(realtimeTools).not.toContain("generate_more_designs");
        expect(chatTools).not.toContain("generate_more_designs");
        expect(realtimeTools).toContain("show_catalog_shelf");
        expect(chatTools).toContain("show_catalog_shelf");
      });

      it("rejects missing or invented catalog items without placing a fallback cabinet", async () => {
        const mgr = createAgentContextManager();
        const { ctx, spies } = makeCustomerVoiceDispatcher();

        for (const args of [{}, { catalogId: "invented-marble-unicorn" }]) {
          const result = await executeToolCall("add_catalog_object", args, {
            contextManager: mgr,
            dispatcherContext: ctx,
          });
          expect(result.success, result.message).toBe(false);
        }

        expect(spies.onAddObject).not.toHaveBeenCalled();
        expect(spies.onAddMultipleObjects).not.toHaveBeenCalled();
      });

      it("rejects a mixed batch before placing any item if one catalog ID is unavailable", async () => {
        const mgr = createAgentContextManager();
        const { ctx, spies } = makeCustomerVoiceDispatcher();
        const result = await executeToolCall(
          "add_catalog_object",
          {
            catalogIds: ["base-standard-36", "invented-marble-unicorn"],
          },
          { contextManager: mgr, dispatcherContext: ctx },
        );

        expect(result.success).toBe(false);
        expect(spies.onAddObject).not.toHaveBeenCalled();
        expect(spies.onAddMultipleObjects).not.toHaveBeenCalled();
      });
    });

    it("routes kitchen and bathroom template requests accurately", () => {
      const mgr = createAgentContextManager();
      expect(recognizeIntent("show kitchen design", mgr, []).steps?.[0]?.args?.category).toBe("kitchen_templates");
      expect(recognizeIntent("show bathroom templates", mgr, []).steps?.[0]?.args?.category).toBe("bathroom_templates");
    });

    it("routes explicit door and window requests to doors/windows shelves", () => {
      const mgr = createAgentContextManager();
      expect(recognizeIntent("show me door design", mgr, []).steps?.[0]?.args?.category).toBe("doors");
      expect(recognizeIntent("show me windows", mgr, []).steps?.[0]?.args?.category).toBe("windows");
    });

    it("routes flooring, ceiling, chairs, and tables accurately without bundling", () => {
      const mgr = createAgentContextManager();
      expect(recognizeIntent("show me flooring", mgr, []).steps?.[0]?.args?.category).toBe("flooring");
      expect(recognizeIntent("show me ceiling design", mgr, []).steps?.[0]?.args?.category).toBe("ceiling");
      expect(recognizeIntent("show chairs", mgr, []).steps?.[0]?.args?.category).toBe("chairs");
      expect(recognizeIntent("show tables", mgr, []).steps?.[0]?.args?.category).toBe("tables");
      expect(recognizeIntent("show me wall design", mgr, []).steps?.[0]?.args?.category).toBe("wall_designs");
    });

    it("overrides LLM misrouting (wall_designs/doors/flooring) when customer asked for 'show room design'", async () => {
      const mgr = createAgentContextManager();
      const det = recognizeIntent("show room design", mgr, []);
      expect(det.steps?.[0]?.tool).toBe("show_catalog_shelf");
      expect(det.steps?.[0]?.args?.category).toBe("templates");

      const llmMisroutedArgs = { category: "wall_designs" };
      const guardedArgs = { ...llmMisroutedArgs, ...det.steps![0].args };

      const { ctx, spies } = makeCustomerVoiceDispatcher();
      await executeToolCall("show_catalog_shelf", guardedArgs, {
        contextManager: mgr,
        dispatcherContext: ctx,
      });
      expect(spies.openCatalogShelf).toHaveBeenCalledWith("templates");
    });
  });

  describe("4. Template Application by Voice ('add this template' / named templates)", () => {
    it("applies the hovered template when customer says 'add this template'", async () => {
      const mgr = createAgentContextManager();
      const intent = recognizeIntent("add this template", mgr, []);
      expect(intent.type).toBe("tool_plan");
      expect(intent.steps?.[0]?.tool).toBe("apply_template");

      const { ctx, spies } = makeCustomerVoiceDispatcher("kitchen-single-dining");
      const res = await executeToolCall(
        intent.steps![0].tool,
        intent.steps![0].args,
        { contextManager: mgr, dispatcherContext: ctx },
      );
      expect(res.success).toBe(true);
      expect(spies.onApplyTemplate).toHaveBeenCalledTimes(1);
      expect(spies.onApplyTemplate.mock.calls[0][0].id).toBe("kitchen-single-dining");
    });

    it("applies named templates by fuzzy title or ID", async () => {
      const mgr = createAgentContextManager();
      const { ctx, spies } = makeCustomerVoiceDispatcher();
      const res = await executeToolCall(
        "apply_template",
        // An explicitly named template is consent to replace the current items.
        { templateId: "Master Bathroom Luxury Suite", replaceExisting: true },
        { contextManager: mgr, dispatcherContext: ctx },
      );
      expect(res.success).toBe(true);
      expect(spies.onApplyTemplate.mock.calls[0][0].id).toBe("bath-master-suite");
    });
  });

  describe("5. Customer Room Actions & Navigation Execution", () => {
    it("handles room resize, L-shape layout, and 3D inside camera", async () => {
      const mgr = createAgentContextManager();
      const { ctx, spies } = makeCustomerVoiceDispatcher();

      const resizePlan = parsePlan("resize room to 14 by 12 feet");
      expect(resizePlan[0]?.tool).toBe("create_or_resize_room");
      await executeToolCall(
        resizePlan[0].tool,
        resizePlan[0].args,
        { contextManager: mgr, dispatcherContext: ctx },
      );
      expect(spies.onUpdateDimensions).toHaveBeenCalled();

      const layoutPlan = parsePlan("apply L shape layout");
      expect(layoutPlan[0]?.tool).toBe("apply_kitchen_layout");
      await executeToolCall(
        layoutPlan[0].tool,
        layoutPlan[0].args,
        { contextManager: mgr, dispatcherContext: ctx },
      );
      expect(spies.onApplyLayout).toHaveBeenCalledWith("l_shape");

      const camIntent = recognizeIntent("move me inside the room", mgr, []);
      expect(camIntent.steps?.[0]?.tool).toBe("set_3d_camera");

      const moreIntent = recognizeIntent("show me more refrigerator designs", mgr, []);
      expect(moreIntent.steps?.[0]).toMatchObject({
        tool: "show_catalog_shelf",
        args: { category: "appliances" },
      });
      await executeToolCall(
        moreIntent.steps![0].tool,
        moreIntent.steps![0].args,
        { contextManager: mgr, dispatcherContext: ctx },
      );
      expect(spies.openCatalogShelf).toHaveBeenCalledWith("appliances");
    });

    it("adjusts overlapping north wall cabinets clear of a north window", async () => {
      const mgr = createAgentContextManager();
      const onUpdateObject = vi.fn();
      const ctx: ActionDispatcherContext = {
        onUpdateObject,
        project: {
          name: "North Window Kitchen",
          roomType: "kitchen",
          dimensions: { widthInches: 168, lengthInches: 144, heightInches: 108 },
          openings: [
            {
              id: "win-north",
              name: 'Garden Window 48"',
              type: "window",
              wall: "north",
              offsetInches: 72,
              widthInches: 48,
              heightInches: 48,
              sillHeightInches: 36,
            },
          ],
          objects: [
            {
              id: "cab-overlap",
              catalogId: "wall-standard-36",
              name: 'Upper Cabinet 36"',
              category: "wall_cabinet",
              position: { x: 60, y: 54, z: 0 },
              rotation: 0,
              dimensions: { width: 36, height: 30, depth: 12 },
            },
          ],
          materials: {},
        },
      };

      const intent = recognizeIntent(
        "adjust cabinets so they don't cover the window in north wall",
        mgr,
        ctx.project.objects,
      );
      expect(intent.steps?.[0]?.tool).toBe("customize_object");
      expect(intent.steps?.[0]?.args?.avoidOpenings).toBe(true);
      expect(intent.steps?.[0]?.args?.wall).toBe("north");

      const res = await executeToolCall(
        intent.steps![0].tool,
        intent.steps![0].args,
        { contextManager: mgr, dispatcherContext: ctx },
      );
      expect(res.success).toBe(true);
      expect(onUpdateObject).toHaveBeenCalledTimes(1);
      const newX = onUpdateObject.mock.calls[0][1].position.x;
      expect(newX + 36 <= 72 || newX >= 120).toBe(true);
    });

    it("skips north window when filling north wall with cabinets", async () => {
      const mgr = createAgentContextManager();
      const onAddMultipleObjects = vi.fn();
      const ctx: ActionDispatcherContext = {
        onAddMultipleObjects,
        project: {
          name: "North Window Fill Test",
          roomType: "kitchen",
          dimensions: { widthInches: 180, lengthInches: 144, heightInches: 108 },
          openings: [
            {
              id: "win-north",
              name: 'Window 48"',
              type: "window",
              wall: "north",
              offsetInches: 66,
              widthInches: 48,
              heightInches: 48,
              sillHeightInches: 36,
            },
          ],
          objects: [],
          materials: {},
        },
      };

      const res = await executeToolCall(
        "add_catalog_object",
        { catalogId: "wall-standard-36", wall: "north", fillWall: true },
        { contextManager: mgr, dispatcherContext: ctx },
      );
      expect(res.success).toBe(true);
      expect(onAddMultipleObjects).toHaveBeenCalledTimes(1);
      const placed: any[] = onAddMultipleObjects.mock.calls[0][0];
      expect(placed.length).toBeGreaterThanOrEqual(2);
      for (const cab of placed) {
        const cabEnd = cab.position.x + cab.dimensions.width;
        expect(cabEnd <= 66 || cab.position.x >= 114).toBe(true);
      }
    });

    it("removes or shifts overlapping cabinets on a full wall and handles natural user phrasing", async () => {
      const mgr = createAgentContextManager();
      const onUpdateObject = vi.fn();
      const onDeleteObject = vi.fn();
      const ctx: ActionDispatcherContext = {
        onUpdateObject,
        onDeleteObject,
        project: {
          name: "Full Wall Overlap Test",
          roomType: "kitchen",
          dimensions: { widthInches: 180, lengthInches: 144, heightInches: 108 },
          openings: [
            {
              id: "win-north-alias",
              name: "North Window",
              type: "window",
              wall: "north",
              offset: 72,
              width: 36,
              height: 48,
              elevation: 42,
            },
          ],
          objects: [
            { id: "c1", catalogId: "wall-standard-36", name: "Cab 1", category: "wall_cabinet", position: { x: 0, y: 54, z: 0 }, rotation: 0, dimensions: { width: 36, height: 30, depth: 12 } },
            { id: "c2", catalogId: "wall-standard-36", name: "Cab 2", category: "wall_cabinet", position: { x: 36, y: 54, z: 0 }, rotation: 0, dimensions: { width: 36, height: 30, depth: 12 } },
            { id: "c3", catalogId: "wall-standard-36", name: "Cab 3", category: "wall_cabinet", position: { x: 72, y: 54, z: 0 }, rotation: 0, dimensions: { width: 36, height: 30, depth: 12 } },
            { id: "c4", catalogId: "wall-standard-36", name: "Cab 4", category: "wall_cabinet", position: { x: 108, y: 54, z: 0 }, rotation: 0, dimensions: { width: 36, height: 30, depth: 12 } },
            { id: "c5", catalogId: "wall-standard-36", name: "Cab 5", category: "wall_cabinet", position: { x: 144, y: 54, z: 0 }, rotation: 0, dimensions: { width: 36, height: 30, depth: 12 } },
          ],
          materials: {},
        },
      };

      const intent = recognizeIntent(
        "Now, I want that currently a cabinet comes on the top of the window. Can we adjust that cabinet in such a way that it will display after the window in the same wall?",
        mgr,
        ctx.project.objects,
      );
      expect(intent.steps?.[0]?.tool).toBe("customize_object");
      expect(intent.steps?.[0]?.args?.avoidOpenings).toBe(true);

      const res = await executeToolCall(
        intent.steps![0].tool,
        intent.steps![0].args,
        { contextManager: mgr, dispatcherContext: ctx },
      );
      expect(res.success).toBe(true);
      expect(onDeleteObject).toHaveBeenCalledWith("c3");
      expect(onDeleteObject).toHaveBeenCalledTimes(1);
    });

    it("fills both before and after a window when user asks to fill whole wall avoiding the window", async () => {
      const mgr = createAgentContextManager();
      const onAddMultipleObjects = vi.fn();
      const ctx: ActionDispatcherContext = {
        onAddMultipleObjects,
        project: {
          name: "Fill Both Sides Test",
          roomType: "kitchen",
          dimensions: { widthInches: 144, lengthInches: 144, heightInches: 108 },
          openings: [
            {
              id: "win-center",
              name: 'Window 48"',
              type: "window",
              wall: "north",
              offsetInches: 42,
              widthInches: 48,
              heightInches: 48,
              sillHeightInches: 36,
            },
          ],
          objects: [],
          materials: {},
        },
      };

      const intent = recognizeIntent(
        "fill whole north wall with cabinets just avoid to add any cabinet on the window which is placed in that wall",
        mgr,
        ctx.project.objects,
      );
      expect(intent.steps?.[0]?.tool).toBe("add_catalog_object");
      expect(intent.steps?.[0]?.args?.fillWall).toBe(true);
      expect(intent.steps?.[0]?.args?.wall).toBe("north");

      const res = await executeToolCall(
        intent.steps![0].tool,
        intent.steps![0].args,
        { contextManager: mgr, dispatcherContext: ctx },
      );
      expect(res.success).toBe(true);
      expect(onAddMultipleObjects).toHaveBeenCalledTimes(1);
      const placed: any[] = onAddMultipleObjects.mock.calls[0][0];
      const beforeWindow = placed.filter((c) => c.position.x + c.dimensions.width <= 42);
      const afterWindow = placed.filter((c) => c.position.x >= 90);
      const overlappingWindow = placed.filter(
        (c) => c.position.x < 90 && c.position.x + c.dimensions.width > 42,
      );
      expect(beforeWindow.length).toBeGreaterThanOrEqual(1);
      expect(afterWindow.length).toBeGreaterThanOrEqual(1);
      expect(overlappingWindow.length).toBe(0);
    });
  });
});
