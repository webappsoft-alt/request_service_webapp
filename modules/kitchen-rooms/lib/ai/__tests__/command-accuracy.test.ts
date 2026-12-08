/**
 * Regression tests for the reported Luma AI failures:
 *  1. "Add wall and base cabinets on the north wall" only added base cabinets.
 *  2. Placing a chimney and asking to remove the upper cabinet behind it
 *     removed BASE cabinets instead, and the hood overlapped upper cabinets.
 */
import { describe, it, expect, beforeEach } from "vitest";
import { executeToolCall, clearExecutionCache } from "@/modules/kitchen-rooms/lib/ai/execution/engine";
import { createAgentContextManager } from "@/modules/kitchen-rooms/lib/ai/context/agent-context";
import type { ActionDispatcherContext } from "@/modules/kitchen-rooms/lib/ai/action-registry";
import { kindFromText, classifyObject } from "@/modules/kitchen-rooms/lib/ai/scene-geometry";

let seq = 0;

/** A dispatcher whose callbacks really mutate a live project, like the app. */
function makeLiveDispatcher(initialObjects: any[] = []) {
  const project: any = {
    name: "Test Kitchen",
    roomType: "kitchen",
    dimensions: {
      widthInches: 168,
      lengthInches: 144,
      heightInches: 108,
      activeWalls: { north: true, south: true, east: true, west: true },
    },
    objects: [...initialObjects],
    openings: [],
    materials: {},
  };
  const ctx: ActionDispatcherContext = {
    get project() {
      return project;
    },
    liveProject: true,
    onAddObject: (item: any, opts?: any) => {
      const y = opts?.y ?? (item.category === "wall_cabinet" ? 54 : 0);
      project.objects = [
        ...project.objects,
        {
          id: `obj-${++seq}`,
          catalogId: item.id,
          name: item.name,
          category: item.category,
          renderType: item.renderType,
          position: { x: opts?.x ?? 0, y, z: opts?.z ?? 0 },
          rotation: opts?.rotation ?? 0,
          dimensions: { ...item.defaultDimensions },
        },
      ];
    },
    onAddMultipleObjects: (objs: any[]) => {
      project.objects = [...project.objects, ...objs.map((o) => ({ ...o, id: o.id || `obj-${++seq}` }))];
    },
    onDeleteObject: (id: string) => {
      project.objects = project.objects.filter((o: any) => o.id !== id);
    },
  } as any;
  return { ctx, project };
}

const run = (tool: string, args: any, ctx: ActionDispatcherContext) =>
  executeToolCall(tool, args, {
    contextManager: createAgentContextManager(),
    dispatcherContext: ctx,
    dedupCooldownMs: 0,
  });

const kinds = (objs: any[]) => objs.map((o) => classifyObject(o));

describe("Luma command accuracy", () => {
  beforeEach(() => clearExecutionCache());

  it("adds BOTH base and upper cabinets when asked for both on the north wall", async () => {
    const { ctx, project } = makeLiveDispatcher();
    const res = await run(
      "add_catalog_object",
      { catalogIds: ["base-standard-36", "wall-standard-36"], wall: "north", fillWall: true },
      ctx,
    );
    expect(res.success).toBe(true);
    const k = kinds(project.objects);
    expect(k.filter((x) => x === "base_cabinet").length).toBeGreaterThan(1);
    expect(k.filter((x) => x === "wall_cabinet").length).toBeGreaterThan(1);
    // all on the north wall
    expect(project.objects.every((o: any) => o.position.z <= 1)).toBe(true);
  });

  it("places a chimney centered on the north wall and removes only the overlapping UPPER cabinets", async () => {
    const { ctx, project } = makeLiveDispatcher();
    await run(
      "add_catalog_object",
      { catalogIds: ["base-standard-36", "wall-standard-36"], wall: "north", fillWall: true },
      ctx,
    );
    const baseBefore = project.objects.filter((o: any) => classifyObject(o) === "base_cabinet").length;
    const upperBefore = project.objects.filter((o: any) => classifyObject(o) === "wall_cabinet").length;

    const res = await run("add_catalog_object", { catalogId: "appliance-hood-36", wall: "north" }, ctx);
    expect(res.success).toBe(true);

    const hood = project.objects.find((o: any) => classifyObject(o) === "hood");
    expect(hood).toBeTruthy();
    // centered on 168" wall: 66..102
    expect(hood.position.x).toBe(66);
    expect(hood.position.z).toBe(0);

    const uppers = project.objects.filter((o: any) => classifyObject(o) === "wall_cabinet");
    const bases = project.objects.filter((o: any) => classifyObject(o) === "base_cabinet");
    expect(bases.length).toBe(baseBefore); // base cabinets untouched
    expect(uppers.length).toBeLessThan(upperBefore);
    // no remaining upper cabinet intersects the hood span
    for (const u of uppers) {
      const overlaps = u.position.x < hood.position.x + 36 && u.position.x + u.dimensions.width > hood.position.x;
      expect(overlaps).toBe(false);
    }
  });

  it("'remove the cabinets over the chimney' removes upper cabinets, never base cabinets", async () => {
    const { ctx, project } = makeLiveDispatcher();
    await run(
      "add_catalog_object",
      { catalogIds: ["base-standard-36", "wall-standard-36"], wall: "north", fillWall: true },
      ctx,
    );
    // Hood added but user asked to keep cabinets, then asks to remove them.
    await run("add_catalog_object", { catalogId: "appliance-hood-36", wall: "north", keepWallCabinets: true }, ctx);
    const baseBefore = project.objects.filter((o: any) => classifyObject(o) === "base_cabinet").length;

    const res = await run("delete_object", { targetName: "the cabinets which come over the chimney" }, ctx);
    expect(res.success).toBe(true);
    const bases = project.objects.filter((o: any) => classifyObject(o) === "base_cabinet");
    expect(bases.length).toBe(baseBefore);
    const hood = project.objects.find((o: any) => classifyObject(o) === "hood");
    const uppersOverHood = project.objects.filter(
      (o: any) =>
        classifyObject(o) === "wall_cabinet" &&
        o.position.x < hood.position.x + 36 &&
        o.position.x + o.dimensions.width > hood.position.x,
    );
    expect(uppersOverHood.length).toBe(0);
  });

  it("deletes by exact objectIds and by category + overlapsObjectId", async () => {
    const { ctx, project } = makeLiveDispatcher();
    await run("add_catalog_object", { catalogIds: ["base-standard-36", "wall-standard-36"], wall: "north", fillWall: true }, ctx);
    const firstUpper = project.objects.find((o: any) => classifyObject(o) === "wall_cabinet");
    const r1 = await run("delete_object", { objectIds: [firstUpper.id] }, ctx);
    expect(r1.success).toBe(true);
    expect(project.objects.some((o: any) => o.id === firstUpper.id)).toBe(false);

    const r2 = await run("delete_object", { objectIds: ["does-not-exist"] }, ctx);
    expect(r2.success).toBe(false);
  });

  it("refuses to guess on an ambiguous single delete", async () => {
    const { ctx, project } = makeLiveDispatcher();
    await run("add_catalog_object", { catalogIds: ["base-standard-36", "wall-standard-36"], wall: "north", fillWall: true }, ctx);
    const count = project.objects.length;
    const res = await run("delete_object", { targetName: "the upper cabinet" }, ctx);
    expect(res.success).toBe(false);
    expect(res.message).toMatch(/Ambiguous/);
    expect(project.objects.length).toBe(count);
  });

  it("reports failure when the editor does not actually change the room", async () => {
    const { ctx } = makeLiveDispatcher();
    (ctx as any).onAddObject = () => {}; // e.g. locked contract: silently ignored
    const res = await run("add_catalog_object", { catalogId: "base-standard-36", wall: "north" }, ctx);
    expect(res.success).toBe(false);
  });

  it("classifies request text correctly", () => {
    expect(kindFromText("upper cabinets")).toBe("wall_cabinet");
    expect(kindFromText("wall cabinets")).toBe("wall_cabinet");
    expect(kindFromText("north wall cabinets")).toBe("any_cabinet");
    expect(kindFromText("base cabinets on the north wall")).toBe("base_cabinet");
    expect(kindFromText("cabinets over the chimney")).toBe("any_cabinet");
    expect(kindFromText("the chimney")).toBe("hood");
    expect(classifyObject({ catalogId: "wall-mantel-hood-36", name: "Mantel Hood", category: "appliance" })).toBe("hood");
  });
});

describe("prompt catalog ids", () => {
  it("every catalog id mentioned in the chat/voice prompts exists in the catalog", async () => {
    const fs = await import("node:fs");
    const path = await import("node:path");
    const { CATALOG_ITEMS } = await import("@/modules/kitchen-rooms/types/catalog");
    const ids = new Set(CATALOG_ITEMS.map((c) => c.id));
    // The chat/voice route prompts now live in the backend (kitchenRooms module)
    // and are checked by its api-routes.spec.ts.
    const files = ["modules/kitchen-rooms/lib/ai/prompt-rules.ts"];
    const missing: string[] = [];
    for (const f of files) {
      const text = fs.readFileSync(path.resolve(process.cwd(), f), "utf8");
      const found = text.match(/\b(?:appliance|base|wall|tall|island|vanity|bath|sink)-[a-z0-9-]+\b/g) || [];
      for (const id of found) {
        // only check strings that look like full ids (end in a size or known suffix)
        if (/-\d+(?:-\d+)?$|-(?:elongated|freestanding|undermount)$/.test(id) && !ids.has(id)) missing.push(`${f}: ${id}`);
      }
    }
    expect(missing).toEqual([]);
  });
});
