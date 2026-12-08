/**
 * Regressions from voice testing:
 *  1. "Place the flower decorator on the table" put the vase UNDER the table.
 *  2. A second painting landed on top of / behind the first one.
 */
import { describe, it, expect, beforeEach } from "vitest";
import { executeToolCall, clearExecutionCache } from "@/modules/kitchen-rooms/lib/ai/execution/engine";
import { createAgentContextManager } from "@/modules/kitchen-rooms/lib/ai/context/agent-context";
import { resolveCatalogItem } from "@/modules/kitchen-rooms/lib/ai/action-registry";
import { calculateStackedElevation } from "@/modules/kitchen-rooms/lib/object-stacking";
import { findWallSlot, rectOf, rectsOverlap, findSupport } from "@/modules/kitchen-rooms/lib/spatial/placement";

const room = { widthInches: 168, lengthInches: 144 };
let seq = 0;

function makeLive(initial: any[] = [], openings: any[] = []) {
  const project: any = { dimensions: { ...room, heightInches: 108 }, objects: [...initial], openings };
  const ctx: any = {
    get project() {
      return project;
    },
    liveProject: true,
    onAddObject: (item: any, o?: any) => {
      project.objects = [
        ...project.objects,
        {
          id: `d-${++seq}`,
          catalogId: item.id,
          name: item.name,
          category: item.category,
          subcategory: item.subcategory,
          renderType: item.renderType,
          position: { x: o?.x ?? 0, y: o?.y ?? 0, z: o?.z ?? 0 },
          rotation: o?.rotation ?? 0,
          dimensions: { ...item.defaultDimensions },
        },
      ];
    },
    onAddMultipleObjects: (objs: any[]) => {
      project.objects = [...project.objects, ...objs];
    },
    onUpdateObject: (id: string, patch: any) => {
      project.objects = project.objects.map((o: any) => (o.id === id ? { ...o, ...patch } : o));
    },
  };
  return { ctx, project };
}

const run = (tool: string, args: any, ctx: any, userSaid?: string) => {
  const cm = createAgentContextManager();
  if (userSaid) cm.addUserTurn(userSaid);
  return executeToolCall(tool, args, { contextManager: cm, dispatcherContext: ctx, dedupCooldownMs: 0 });
};

/** Height the 3D viewer draws the item at. */
const renderY = (o: any, all: any[]) =>
  calculateStackedElevation(o, o.position.x, o.position.z, all.filter((x) => x.id !== o.id));

const tableOf = (p: any) => p.objects.find((o: any) => o.subcategory === "table");
const flowers = (p: any) => p.objects.find((o: any) => o.catalogId === "decor-table-flowers");

describe("flowers on the table", () => {
  beforeEach(() => clearExecutionCache());

  it.each(["flower decorator", "flower decor", "flowers", "table flowers", "a bouquet", "flower vase"])(
    "'%s' resolves to the flower vase (never a cabinet)",
    (text) => {
      expect(resolveCatalogItem(text)?.id).toBe("decor-table-flowers");
    },
  );

  it("cabinet words still resolve to cabinets", () => {
    expect(resolveCatalogItem("lower cabinet")?.category).toBe("base_cabinet");
    expect(resolveCatalogItem("corner cabinet")?.id).toBe("base-corner-36");
    expect(resolveCatalogItem("orange vase")?.category).toBe("decor");
  });

  it("the viewer draws a vase that is on the table ON the table (its id contains 'table')", async () => {
    const { ctx, project } = makeLive();
    await run("add_catalog_object", { catalogId: "dining-set-rect-6", wall: "east" }, ctx);
    await run("add_catalog_object", { catalogId: "decor-table-flowers", targetSurface: "table" }, ctx);
    const v = flowers(project);
    expect(v.position.y).toBe(30);
    expect(renderY(v, project.objects)).toBe(30);
    expect(findSupport(v, project.objects)?.id).toBe(tableOf(project).id);
  });

  it("'place the flower decorator on the table' works even when the model omits targetSurface", async () => {
    const { ctx, project } = makeLive();
    await run("add_catalog_object", { catalogId: "dining-set-rect-6", wall: "east" }, ctx);
    const res = await run("add_catalog_object", { catalogId: "flower decorator" }, ctx, "place the flower decorator on the table");
    expect(res.success).toBe(true);
    const v = flowers(project);
    expect(v.position.y).toBe(30);
    expect(renderY(v, project.objects)).toBe(30);
  });

  it("small decor added with no location goes on the table, not the floor", async () => {
    const { ctx, project } = makeLive();
    await run("add_catalog_object", { catalogId: "dining-set-rect-6", wall: "east" }, ctx);
    await run("add_catalog_object", { catalogId: "decor-fruit-bowl" }, ctx);
    const bowl = project.objects.find((o: any) => o.catalogId === "decor-fruit-bowl");
    expect(bowl.position.y).toBe(30);
    expect(findSupport(bowl, project.objects)?.id).toBe(tableOf(project).id);
  });

  it("two decor pieces on one table never overlap", async () => {
    const { ctx, project } = makeLive();
    await run("add_catalog_object", { catalogId: "dining-set-rect-6", wall: "east" }, ctx);
    await run("add_catalog_object", { catalogId: "decor-table-flowers", targetSurface: "table" }, ctx);
    await run("add_catalog_object", { catalogId: "decor-fruit-bowl", targetSurface: "table" }, ctx);
    const v = flowers(project);
    const b = project.objects.find((o: any) => o.catalogId === "decor-fruit-bowl");
    expect(rectsOverlap(rectOf(v), rectOf(b))).toBe(false);
  });
});

describe("paintings never overlap", () => {
  beforeEach(() => clearExecutionCache());

  const wallItems = (p: any) => p.objects.filter((o: any) => (o.position.y ?? 0) >= 40);
  const expectApart = (items: any[], gap = 6) => {
    for (let i = 0; i < items.length; i++)
      for (let j = i + 1; j < items.length; j++) {
        const a = rectOf(items[i]);
        const b = rectOf(items[j]);
        // widen one by the gap: still no overlap → at least `gap` apart
        expect(rectsOverlap({ x0: a.x0 - gap + 0.01, x1: a.x1 + gap - 0.01, z0: a.z0 - gap + 0.01, z1: a.z1 + gap - 0.01 }, b)).toBe(false);
      }
  };

  it.each(["north", "south", "east", "west"])("several pieces on the %s wall sit side by side, 6in apart", async (wall) => {
    const { ctx, project } = makeLive();
    for (const id of ["decor-wall-art-abstract", "decor-wall-art-landscape", "decor-wall-art-bauhaus"]) {
      const res = await run("add_catalog_object", { catalogId: id, wall }, ctx);
      expect(res.success).toBe(true);
    }
    const items = wallItems(project);
    expect(items.length).toBe(3);
    expectApart(items);
    // A piece that no longer fits is reported honestly, never stacked on another.
    const res = await run("add_catalog_object", { catalogId: "decor-wall-mirror-round", wall }, ctx);
    if (res.success) {
      expect(wallItems(project).length).toBe(4);
      expectApart(wallItems(project));
    } else {
      expect(res.message).toMatch(/no free space/);
      expect(wallItems(project).length).toBe(3);
    }
  });

  it("skips a window in the middle of the wall", async () => {
    const window = { wall: "north", type: "window", offsetInches: 60, widthInches: 48, sillHeightInches: 36, heightInches: 48 };
    const { ctx, project } = makeLive([], [window]);
    await run("add_catalog_object", { catalogId: "decor-wall-art-abstract", wall: "north" }, ctx);
    const art = wallItems(project)[0];
    const r = rectOf(art);
    expect(r.x1 <= 60 - 2 || r.x0 >= 108 + 2).toBe(true);
  });

  it("moving a painting onto a wall with another painting keeps both visible", async () => {
    const { ctx, project } = makeLive();
    await run("add_catalog_object", { catalogId: "decor-wall-art-abstract", wall: "west" }, ctx);
    await run("add_catalog_object", { catalogId: "decor-wall-art-landscape", wall: "north" }, ctx);
    const res = await run("move_object", { targetName: "Framed Art", wall: "west" }, ctx);
    expect(res.success).toBe(true);
    const items = wallItems(project);
    expect(items.every((o: any) => rectOf(o).x0 === 0)).toBe(true);
    expectApart(items);
  });

  it("reports a full wall instead of stacking", () => {
    const art = { name: "Art", dimensions: { width: 36, depth: 2, height: 24 } };
    const blockers = [0, 42, 84, 126].map((x, i) => ({
      id: `a${i}`,
      name: `Art ${i}`,
      position: { x, y: 50, z: 0 },
      rotation: 0,
      dimensions: { width: 36, depth: 2, height: 24 },
    }));
    const slot = findWallSlot({ item: art, wall: "north", room, objects: blockers as any, elevation: 50 });
    expect(slot.ok).toBe(false);
    expect(slot.reason).toMatch(/no free space/);
  });
});
