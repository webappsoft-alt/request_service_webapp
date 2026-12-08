/**
 * "Show me the paintings" must show ONLY paintings; "show plants" ONLY plants.
 */
import { describe, it, expect, beforeEach } from "vitest";
import { CATALOG_ITEMS } from "@/modules/kitchen-rooms/types/catalog";
import {
  DECOR_GROUPS,
  decorGroupOf,
  decorGroupsInText,
  itemsForDecorShelf,
  encodeDecorShelf,
  decorShelfTitle,
} from "@/modules/kitchen-rooms/lib/catalog/decor-groups";
import { recognizeIntent } from "@/modules/kitchen-rooms/lib/ai/intent/recognizer";
import { createAgentContextManager } from "@/modules/kitchen-rooms/lib/ai/context/agent-context";
import { executeToolCall, clearExecutionCache } from "@/modules/kitchen-rooms/lib/ai/execution/engine";

describe("decor taxonomy", () => {
  it("every decor catalog item belongs to exactly one group", () => {
    for (const item of CATALOG_ITEMS.filter((i) => i.category === "decor")) {
      expect(decorGroupOf(item), item.id).toBeDefined();
    }
  });

  it("every group has items", () => {
    for (const g of DECOR_GROUPS) {
      expect(itemsForDecorShelf(g.id, CATALOG_ITEMS).length, g.id).toBeGreaterThan(0);
    }
  });

  it("paintings shelf contains ONLY paintings", () => {
    const items = itemsForDecorShelf("decor_wall_art", CATALOG_ITEMS);
    expect(items.length).toBe(3);
    expect(items.every((i) => i.renderType === "decor_wall_art")).toBe(true);
  });

  it("plants shelf contains ONLY plants", () => {
    const items = itemsForDecorShelf("decor_plants", CATALOG_ITEMS);
    expect(items.every((i) => i.renderType === "decor_plant" || i.renderType === "decor_herbs")).toBe(true);
    expect(items.some((i) => i.renderType === "decor_wall_art")).toBe(false);
  });

  it("combined shelves and the full decor shelf", () => {
    const both = itemsForDecorShelf(encodeDecorShelf(["decor_wall_art", "decor_plants"]), CATALOG_ITEMS);
    expect(new Set(both.map((i) => decorGroupOf(i)))).toEqual(new Set(["decor_wall_art", "decor_plants"]));
    expect(itemsForDecorShelf("decor", CATALOG_ITEMS).length).toBe(CATALOG_ITEMS.filter((i) => i.category === "decor").length);
    expect(decorShelfTitle("decor_wall_art")).toBe("Paintings & Wall Art");
  });

  it.each([
    ["show me the paintings", ["decor_wall_art"]],
    ["show me some pictures", ["decor_wall_art"]],
    ["show me the plants", ["decor_plants"]],
    ["show me some floor plants", ["decor_plants"]],
    ["show vases", ["decor_vases"]],
    ["show me a flower vase", ["decor_vases"]],
    ["show mirrors", ["decor_mirrors"]],
    ["show me paintings and plants", ["decor_wall_art", "decor_plants"]],
    ["open the catalog shelf", []],
  ])("%s", (text, expected) => {
    expect(decorGroupsInText(text)).toEqual(expected);
  });
});

describe("decor shelf intents", () => {
  beforeEach(() => clearExecutionCache());

  const shelfOf = (text: string) => {
    const r = recognizeIntent(text, createAgentContextManager(), []);
    return r.type === "tool_plan" ? r.steps[0] : undefined;
  };

  it("recognizer opens only the requested decor type", () => {
    expect(shelfOf("show me the paintings")).toMatchObject({ tool: "show_catalog_shelf", args: { category: "decor_wall_art" } });
    expect(shelfOf("show me plants")).toMatchObject({ tool: "show_catalog_shelf", args: { category: "decor_plants" } });
    expect(shelfOf("show me paintings and plants")?.args).toMatchObject({ decorTypes: ["decor_wall_art", "decor_plants"] });
    expect(shelfOf("show me more paintings")?.args?.category).toBe("decor_wall_art");
  });

  it("does not hijack non-decor shelves", () => {
    expect(shelfOf("show me dining tables")?.args?.category).toBe("tables");
    expect(shelfOf("show me wall colors")?.args?.category).toBe("wall_colors");
  });

  const openedFor = async (args: any, userSaid: string) => {
    let opened = "";
    const cm = createAgentContextManager();
    cm.addUserTurn(userSaid);
    const res = await executeToolCall("show_catalog_shelf", args, {
      contextManager: cm,
      dispatcherContext: { openCatalogShelf: (c: string) => (opened = c) } as any,
      dedupCooldownMs: 0,
    });
    expect(res.success).toBe(true);
    return opened;
  };

  it("narrows a generic 'decor' tool call to what the user asked for", async () => {
    expect(await openedFor({ category: "decor" }, "show me the paintings")).toBe("decor_wall_art");
    expect(await openedFor({ category: "decor" }, "can you show me plants")).toBe("decor_plants");
    expect(await openedFor({ category: "decor" }, "show me paintings and plants")).toBe("decor_wall_art+decor_plants");
    expect(await openedFor({ category: "decor" }, "show me some decor")).toBe("decor");
  });

  it("an 'add' sent for a browse request opens the precise decor shelf", async () => {
    let opened = "";
    const cm = createAgentContextManager();
    cm.addUserTurn("show me the paintings");
    await executeToolCall("add_catalog_object", { catalogId: "decor-wall-art-abstract" }, {
      contextManager: cm,
      dispatcherContext: { openCatalogShelf: (c: string) => (opened = c) } as any,
      dedupCooldownMs: 0,
    });
    expect(opened).toBe("decor_wall_art");
  });
});
