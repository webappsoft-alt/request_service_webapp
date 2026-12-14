import { describe, it, expect, beforeEach } from "vitest";
import {
  planDiningGroupOnSide,
  placeOnSurface,
  carryRestingItems,
  findSupport,
  supportStatus,
  rectOf,
  rectInsideRoom,
  rectsOverlap,
  spanOf,
} from "@/modules/kitchen-rooms/lib/spatial/placement";
import { calculateStackedElevation } from "@/modules/kitchen-rooms/lib/object-stacking";
import { executeToolCall, clearExecutionCache } from "@/modules/kitchen-rooms/lib/ai/execution/engine";
import { createAgentContextManager } from "@/modules/kitchen-rooms/lib/ai/context/agent-context";
import type { ActionDispatcherContext } from "@/modules/kitchen-rooms/lib/ai/action-registry";

const ROOM = { widthInches: 168, lengthInches: 144, heightInches: 108 };
const TABLE_72 = { catalogId: "dining-table-rect-72", name: "Dining Table 72", dimensions: { width: 72, height: 30, depth: 36 } };
const CHAIR = { width: 20, depth: 20, height: 33 };

const table = (over: any = {}) => ({
  id: "t1",
  catalogId: "dining-table-rect-72",
  name: "Dining Table",
  category: "furniture",
  subcategory: "table",
  position: { x: 40, y: 0, z: 40 },
  rotation: 0,
  dimensions: { width: 72, height: 30, depth: 36 },
  ...over,
});
const bowl = (over: any = {}) => ({
  id: "b1",
  catalogId: "decor-fruit-bowl",
  name: "Fruit Bowl",
  category: "decor",
  renderType: "decor_fruit_bowl",
  position: { x: 69, y: 30, z: 51 },
  rotation: 0,
  dimensions: { width: 14, height: 10, depth: 14 },
  ...over,
});

describe("Table + chairs on a side (orientation contract)", () => {
  it("east side: long axis North–South, chairs on east & west facing the table", () => {
    const plan = planDiningGroupOnSide({ table: TABLE_72, chair: CHAIR, side: "east", room: ROOM, obstacles: [] });
    expect(plan.ok).toBe(true);
    const t = plan.table!;
    expect(t.spanZ).toBe(72); // long axis along Z = North–South
    expect(t.spanX).toBe(36);
    expect(plan.longAxis).toBe("north-south");
    const tableRect = { x0: t.x, x1: t.x + t.spanX, z0: t.z, z1: t.z + t.spanZ };
    const seats = plan.seats!;
    expect(seats.length).toBeGreaterThanOrEqual(4);
    for (const s of seats) {
      const sp = spanOf(CHAIR, s.rotation);
      const r = { x0: s.x, x1: s.x + sp.spanX, z0: s.z, z1: s.z + sp.spanZ };
      expect(rectInsideRoom(r, ROOM)).toBe(true);
      expect(rectsOverlap(r, tableRect)).toBe(false);
      if (r.x1 <= tableRect.x0) expect(s.rotation).toBe(90); // west side faces east
      else if (r.x0 >= tableRect.x1) expect(s.rotation).toBe(270); // east side faces west
      else throw new Error("chair not on east/west side");
      // chair lies within the table's North–South extent
      expect(r.z0).toBeGreaterThanOrEqual(tableRect.z0 - 0.01);
      expect(r.z1).toBeLessThanOrEqual(tableRect.z1 + 0.01);
    }
    // centered along the east wall, kept off the wall so east chairs fit
    expect(t.z).toBe(Math.round((144 - 72) / 2));
    expect(ROOM.widthInches - (t.x + t.spanX)).toBe(CHAIR.depth + 4 + 6);
  });

  it("north side: long axis East–West, chairs on north & south", () => {
    const plan = planDiningGroupOnSide({ table: TABLE_72, chair: CHAIR, side: "north", room: ROOM, obstacles: [] });
    expect(plan.ok).toBe(true);
    expect(plan.longAxis).toBe("east-west");
    for (const s of plan.seats!) expect([0, 180]).toContain(s.rotation);
  });

  it("slides along the wall to avoid an obstacle instead of overlapping it", () => {
    const blocker = { id: "x", name: "Fridge", category: "appliance", catalogId: "appliance-fridge-36", position: { x: 100, y: 0, z: 40 }, rotation: 0, dimensions: { width: 40, height: 70, depth: 30 } };
    const plan = planDiningGroupOnSide({ table: TABLE_72, chair: CHAIR, side: "east", room: ROOM, obstacles: [blocker] });
    expect(plan.ok).toBe(true);
    const t = plan.table!;
    expect(rectsOverlap({ x0: t.x, x1: t.x + t.spanX, z0: t.z, z1: t.z + t.spanZ }, rectOf(blocker))).toBe(false);
  });

  it("fails cleanly (no invented coordinates) when the room is too small", () => {
    const plan = planDiningGroupOnSide({ table: TABLE_72, chair: CHAIR, side: "east", room: { widthInches: 60, lengthInches: 60 }, obstacles: [] });
    expect(plan.ok).toBe(false);
    expect(plan.table).toBeUndefined();
    expect(plan.reason).toMatch(/too small|No clear spot/);
  });

  it("ignores tabletop decor and high wall items as floor obstacles", () => {
    const upper = { id: "u", name: "Upper", category: "wall_cabinet", catalogId: "wall-standard-36", position: { x: 132, y: 54, z: 50 }, rotation: 270, dimensions: { width: 36, height: 30, depth: 12 } };
    const plan = planDiningGroupOnSide({ table: TABLE_72, chair: CHAIR, side: "east", room: ROOM, obstacles: [upper, bowl({ position: { x: 120, y: 0, z: 60 } })] });
    expect(plan.ok).toBe(true);
    expect(plan.table!.z).toBe(36);
  });
});

describe("Surface placement (fruit bowl flush on table)", () => {
  it("rests exactly on the tabletop, centered, fully inside the top", () => {
    const t = table();
    const res = placeOnSurface({ dimensions: { width: 14, height: 10, depth: 14 } }, t, [t]);
    expect(res.ok).toBe(true);
    expect(res.position!.y).toBe(30); // table.y + table.height
    expect(res.position!.x).toBe(40 + (72 - 14) / 2);
    expect(res.position!.z).toBe(40 + (36 - 14) / 2);
  });

  it("works on a rotated (North–South) table using its rotated footprint", () => {
    const t = table({ rotation: 90 }); // spanX 36, spanZ 72
    const res = placeOnSurface({ dimensions: { width: 14, height: 10, depth: 14 } }, t, [t]);
    expect(res.ok).toBe(true);
    expect(res.position!.x).toBe(40 + (36 - 14) / 2);
    expect(res.position!.z).toBe(40 + (72 - 14) / 2);
  });

  it("does not overlap items already on the table, and fails when full", () => {
    const t = table({ dimensions: { width: 14, height: 30, depth: 14 } });
    const existing = bowl({ position: { x: 40, y: 30, z: 40 } });
    const res = placeOnSurface({ dimensions: { width: 14, height: 10, depth: 14 } }, t, [t, existing]);
    expect(res.ok).toBe(false);
    expect(res.reason).toMatch(/enough clear space/);
  });

  it("support detection and status strings", () => {
    const t = table();
    expect(findSupport(bowl(), [t])?.id).toBe("t1");
    expect(supportStatus(bowl(), [t])).toMatch(/^on:Dining Table \[id:t1\]/);
    expect(supportStatus(bowl({ position: { x: 5, y: 30, z: 5 } }), [t])).toMatch(/FLOATING/);
    expect(supportStatus(bowl({ position: { x: 5, y: 0, z: 5 } }), [t])).toBe("on:floor");
  });

  it("renderer gravity: an item at exactly the table top is recognised as supported", () => {
    const t = table();
    expect(calculateStackedElevation(bowl() as any, 69, 51, [t] as any)).toBe(30);
    // a stale higher y over the table drops to the top
    expect(calculateStackedElevation(bowl({ position: { x: 69, y: 36, z: 51 } }) as any, 69, 51, [t] as any)).toBe(30);
    // no surface beneath → 0 (floor), never the stale height
    expect(calculateStackedElevation(bowl({ position: { x: 5, y: 30, z: 5 } }) as any, 5, 5, [t] as any)).toBe(0);
  });
});

describe("Resting items follow their support", () => {
  it("does not re-check existing support when only adding a new object", () => {
    const t = table();
    const b = bowl();
    const added = {
      id: "new-item",
      catalogId: "decor-plant",
      name: "Plant",
      category: "decor",
      position: { x: 10, y: 0, z: 10 },
      dimensions: { width: 10, height: 20, depth: 10 },
    };
    const next = [t, b, added];

    expect(carryRestingItems([t, b], next)).toBe(next);
  });

  it("moves with the table", () => {
    const t = table();
    const b = bowl();
    const next = [{ ...t, position: { ...t.position, x: 80, z: 20 } }, b];
    const out = carryRestingItems([t, b], next);
    const nb = out.find((o) => o.id === "b1")!;
    expect(nb.position).toEqual({ x: 109, y: 30, z: 31 });
  });

  it("rotates with the table (E–W → N–S) and stays on its top", () => {
    const t = table();
    const b = bowl({ position: { x: 90, y: 30, z: 51 } }); // east half of the table
    const rotated = { ...t, rotation: 90, position: { x: 58, y: 0, z: 22 } }; // same center (76,58)
    const out = carryRestingItems([t, b], [rotated, b]);
    const nb = out.find((o) => o.id === "b1")!;
    const tr = rectOf(rotated as any);
    const br = rectOf(nb as any);
    expect(br.x0).toBeGreaterThanOrEqual(tr.x0);
    expect(br.x1).toBeLessThanOrEqual(tr.x1);
    expect(br.z0).toBeGreaterThanOrEqual(tr.z0);
    expect(br.z1).toBeLessThanOrEqual(tr.z1);
    expect(nb.position.y).toBe(30);
    // bowl center x 97 vs table center 76 → offset +21 in x becomes −21 in z after +90°
    expect((br.z0 + br.z1) / 2).toBeCloseTo(58 - 21, 5);
  });

  it("re-seats on a resized (taller) table", () => {
    const t = table();
    const b = bowl();
    const out = carryRestingItems([t, b], [{ ...t, dimensions: { ...t.dimensions, height: 36 } }, b]);
    expect(out.find((o) => o.id === "b1")!.position.y).toBe(36);
  });

  it("drops to the floor when the table is deleted; untouched otherwise", () => {
    const t = table();
    const b = bowl();
    expect(carryRestingItems([t, b], [b]).find((o) => o.id === "b1")!.position.y).toBe(0);
    const same = [t, b];
    expect(carryRestingItems(same, [t, b])).toEqual([t, b]);
  });
});

// ── End-to-end through the AI tool engine ──────────────────────────────────

let seq = 0;
function liveCtx(objects: any[] = []) {
  const project: any = { dimensions: { ...ROOM }, objects: [...objects], openings: [], materials: {} };
  const commit = (next: any[]) => {
    project.objects = carryRestingItems(project.objects, next);
  };
  const ctx: ActionDispatcherContext = {
    get project() {
      return project;
    },
    liveProject: true,
    onAddObject: (item: any, opts: any) =>
      commit([
        ...project.objects,
        {
          id: `n${++seq}`,
          catalogId: item.id,
          name: item.name,
          category: item.category,
          subcategory: item.subcategory,
          renderType: item.renderType,
          position: { x: opts.x, y: opts.y, z: opts.z },
          rotation: opts.rotation ?? 0,
          dimensions: { ...item.defaultDimensions },
        },
      ]),
    onAddMultipleObjects: (objs: any[]) => commit([...project.objects, ...objs]),
    onUpdateObject: (id: string, patch: any) =>
      commit(project.objects.map((o: any) => (o.id === id ? { ...o, ...patch } : o))),
    onDeleteObject: (id: string) => commit(project.objects.filter((o: any) => o.id !== id)),
  } as any;
  return { ctx, project };
}
const run = (tool: string, args: any, ctx: ActionDispatcherContext) =>
  executeToolCall(tool, args, { contextManager: createAgentContextManager(), dispatcherContext: ctx, dedupCooldownMs: 0 });

describe("AI tools end-to-end", () => {
  beforeEach(() => clearExecutionCache());

  it("dining set on the east side → N–S table, chairs on east & west", async () => {
    const { ctx, project } = liveCtx();
    const res = await run("add_catalog_object", { catalogId: "dining-set-rect-6", wall: "east" }, ctx);
    expect(res.success, res.message).toBe(true);
    const t = project.objects.find((o: any) => o.subcategory === "table");
    const tr = rectOf(t);
    expect(tr.z1 - tr.z0).toBeGreaterThan(tr.x1 - tr.x0);
    const chairs = project.objects.filter((o: any) => o.subcategory === "chair");
    expect(chairs.length).toBeGreaterThan(0);
    for (const c of chairs) {
      const r = rectOf(c);
      expect(r.x1 <= tr.x0 || r.x0 >= tr.x1).toBe(true);
      expect(rectInsideRoom(r, ROOM)).toBe(true);
    }
  });

  it("moving a table to the east side reorients it and takes chairs + bowl along", async () => {
    const t = table();
    const chairs = [
      { id: "c1", catalogId: "dining-chair-modern", name: "Chair 1", category: "furniture", subcategory: "chair", position: { x: 50, y: 0, z: 16 }, rotation: 0, dimensions: { width: 20, height: 33, depth: 20 } },
      { id: "c2", catalogId: "dining-chair-modern", name: "Chair 2", category: "furniture", subcategory: "chair", position: { x: 50, y: 0, z: 80 }, rotation: 180, dimensions: { width: 20, height: 33, depth: 20 } },
    ];
    const { ctx, project } = liveCtx([t, ...chairs, bowl()]);
    const res = await run("move_object", { targetName: "t1", wall: "east" }, ctx);
    expect(res.success, res.message).toBe(true);
    const nt = project.objects.find((o: any) => o.id === "t1");
    const tr = rectOf(nt);
    expect(tr.z1 - tr.z0).toBe(72);
    for (const c of project.objects.filter((o: any) => o.subcategory === "chair")) {
      const r = rectOf(c);
      expect(r.x1 <= tr.x0 || r.x0 >= tr.x1).toBe(true);
      expect([90, 270]).toContain(c.rotation);
    }
    const nb = project.objects.find((o: any) => o.id === "b1");
    expect(findSupport(nb, project.objects)?.id).toBe("t1");
    expect(nb.position.y).toBe(30);
  });

  it("'place the fruit bowl on the table' moves a stranded bowl onto the table (no duplicate)", async () => {
    const t = table();
    const { ctx, project } = liveCtx([t, bowl({ position: { x: 5, y: 34, z: 5 } })]);
    const res = await run("add_catalog_object", { catalogId: "decor-fruit-bowl", targetSurface: "table" }, ctx);
    expect(res.success, res.message).toBe(true);
    const bowls = project.objects.filter((o: any) => o.catalogId === "decor-fruit-bowl");
    expect(bowls.length).toBe(1);
    expect(findSupport(bowls[0], project.objects)?.id).toBe("t1");
    expect(bowls[0].position.y).toBe(30);
  });

  it("move_object with targetSurface places an existing item flush on a specific table", async () => {
    const t1 = table();
    const t2 = table({ id: "t2", position: { x: 40, y: 0, z: 100 }, dimensions: { width: 48, height: 29, depth: 30 } });
    const { ctx, project } = liveCtx([t1, t2, bowl({ position: { x: 5, y: 0, z: 5 } })]);
    const res = await run("move_object", { targetName: "b1", targetSurface: "table", surfaceObjectId: "t2" }, ctx);
    expect(res.success, res.message).toBe(true);
    const nb = project.objects.find((o: any) => o.id === "b1");
    expect(findSupport(nb, project.objects)?.id).toBe("t2");
    expect(nb.position.y).toBe(29);
  });

  it("arrange seating shifts a table that is flush against the east wall", async () => {
    const t = table({ rotation: 90, position: { x: 132, y: 0, z: 36 } }); // N–S, touching east wall
    const { ctx, project } = liveCtx([t, bowl({ position: { x: 143, y: 30, z: 65 } })]);
    const res = await run("arrange_table_seating", { tableTarget: "t1" }, ctx);
    expect(res.success, res.message).toBe(true);
    expect(res.message).toMatch(/shifted .*west/);
    const nt = project.objects.find((o: any) => o.id === "t1");
    const tr = rectOf(nt);
    const chairs = project.objects.filter((o: any) => o.subcategory === "chair");
    expect(chairs.length).toBeGreaterThanOrEqual(4);
    for (const c of chairs) {
      const r = rectOf(c);
      expect(rectInsideRoom(r, ROOM)).toBe(true);
      expect(r.x1 <= tr.x0 || r.x0 >= tr.x1).toBe(true);
    }
    const nb = project.objects.find((o: any) => o.id === "b1");
    expect(findSupport(nb, project.objects)?.id).toBe("t1");
  });
});
