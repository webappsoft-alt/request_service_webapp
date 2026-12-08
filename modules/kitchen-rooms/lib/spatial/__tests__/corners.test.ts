/**
 * Corner placement: "put a plant in the north-west corner", "east north corner", …
 */
import { describe, it, expect, beforeEach } from "vitest";
import { parseCorner, findCornerInText, planCornerPlacement, rectOf, rectsOverlap } from "@/modules/kitchen-rooms/lib/spatial/placement";
import { executeToolCall, clearExecutionCache } from "@/modules/kitchen-rooms/lib/ai/execution/engine";
import { createAgentContextManager } from "@/modules/kitchen-rooms/lib/ai/context/agent-context";
import { resolveCatalogItem } from "@/modules/kitchen-rooms/lib/ai/action-registry";
import type { ActionDispatcherContext } from "@/modules/kitchen-rooms/lib/ai/action-registry";

const room = { widthInches: 168, lengthInches: 144 };
let seq = 0;

function makeLive(initial: any[] = [], openings: any[] = []) {
  const project: any = {
    name: "Corners",
    roomType: "kitchen",
    dimensions: { ...room, heightInches: 108 },
    objects: [...initial],
    openings,
  };
  const ctx: ActionDispatcherContext = {
    get project() {
      return project;
    },
    liveProject: true,
    onAddObject: (item: any, opts?: any) => {
      project.objects = [
        ...project.objects,
        {
          id: `obj-${++seq}`,
          catalogId: item.id,
          name: item.name,
          category: item.category,
          subcategory: item.subcategory,
          renderType: item.renderType,
          // like project-context: wall cabinets default to 54in when no y is given
          position: { x: opts?.x ?? 0, y: opts?.y ?? (item.category === "wall_cabinet" ? 54 : 0), z: opts?.z ?? 0 },
          rotation: opts?.rotation ?? 0,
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
    onDeleteObject: (id: string) => {
      project.objects = project.objects.filter((o: any) => o.id !== id);
    },
  } as any;
  return { ctx, project };
}

const run = (tool: string, args: any, ctx: ActionDispatcherContext, userSaid?: string) => {
  const cm = createAgentContextManager();
  if (userSaid) cm.addUserTurn(userSaid);
  return executeToolCall(tool, args, { contextManager: cm, dispatcherContext: ctx, dedupCooldownMs: 0 });
};

const noOverlaps = (objs: any[]) => {
  const floor = objs.filter((o) => (o.position.y ?? 0) < 40);
  for (let i = 0; i < floor.length; i++)
    for (let j = i + 1; j < floor.length; j++) expect(rectsOverlap(rectOf(floor[i]), rectOf(floor[j]))).toBe(false);
};

describe("corner parsing", () => {
  it.each([
    ["northwest", "north_west"],
    ["north-west", "north_west"],
    ["north west", "north_west"],
    ["west north", "north_west"],
    ["east north", "north_east"],
    ["North East", "north_east"],
    ["NE", "north_east"],
    ["sw", "south_west"],
    ["south_east", "south_east"],
    ["top left", "north_west"],
    ["bottom right", "south_east"],
  ])("%s → %s", (raw, expected) => {
    expect(parseCorner(raw)).toBe(expected);
  });

  it("rejects non-corners instead of guessing", () => {
    expect(parseCorner("north")).toBeUndefined();
    expect(parseCorner("north south")).toBeUndefined();
    expect(parseCorner("")).toBeUndefined();
  });

  it("finds a corner inside a sentence", () => {
    expect(findCornerInText("place a plant in the east north corner")).toBe("north_east");
    expect(findCornerInText("put the fig tree in the north-west corner please")).toBe("north_west");
    expect(findCornerInText("move it to the corner of the room at south west")).toBe("south_west");
    expect(findCornerInText("add a corner cabinet")).toBeUndefined();
  });

  it("a corner location never turns a plant into a corner cabinet", () => {
    expect(resolveCatalogItem("plant in the northwest corner")?.category).toBe("decor");
    expect(resolveCatalogItem("corner cabinet")?.id).toBe("base-corner-36");
  });
});

describe("planCornerPlacement", () => {
  const plant = { name: "Plant", dimensions: { width: 20, depth: 20, height: 42 } };

  it("floor item sits in the exact corner, facing into the room", () => {
    const nw = planCornerPlacement({ item: plant, corner: "north_west", room, objects: [], mount: "floor" });
    expect(nw).toMatchObject({ ok: true, x: 2, z: 2, y: 0, rotation: 0 });
    const se = planCornerPlacement({ item: plant, corner: "south_east", room, objects: [], mount: "floor" });
    expect(se).toMatchObject({ ok: true, x: 168 - 2 - 20, z: 144 - 2 - 20, rotation: 180 });
  });

  it("slides out of an occupied corner without overlapping", () => {
    const blocker = { id: "b", name: "Fridge", position: { x: 0, y: 0, z: 0 }, dimensions: { width: 36, depth: 30, height: 70 }, rotation: 0 };
    const p = planCornerPlacement({ item: plant, corner: "north_west", room, objects: [blocker as any], mount: "floor" });
    expect(p.ok).toBe(true);
    expect(rectsOverlap({ x0: p.x!, x1: p.x! + 20, z0: p.z!, z1: p.z! + 20 }, rectOf(blocker as any))).toBe(false);
    expect(p.slid).toBeGreaterThan(0);
  });

  it("fails clearly when the corner area is full", () => {
    const big = { id: "big", name: "Island", position: { x: 0, y: 0, z: 0 }, dimensions: { width: 168, depth: 144, height: 36 }, rotation: 0 };
    const p = planCornerPlacement({ item: plant, corner: "north_west", room, objects: [big as any], mount: "floor" });
    expect(p.ok).toBe(false);
    expect(p.reason).toMatch(/occupied by Island/);
  });

  it("wall art hangs on the corner's north wall, or on the east wall when asked", () => {
    const art = { name: "Art", dimensions: { width: 36, depth: 2, height: 24 } };
    const north = planCornerPlacement({ item: art, corner: "north_east", room, objects: [], mount: "wall", elevation: 50, gap: 6 });
    expect(north).toMatchObject({ ok: true, wall: "north", rotation: 0, z: 0, x: 168 - 6 - 36, y: 50 });
    const east = planCornerPlacement({ item: art, corner: "north_east", room, objects: [], mount: "wall", elevation: 50, gap: 6, wall: "east" });
    expect(east).toMatchObject({ ok: true, wall: "east", rotation: 270, x: 168 - 2, z: 6 });
  });

  it("wall items skip a window at the corner", () => {
    const cab = { name: "Upper", dimensions: { width: 30, depth: 12, height: 30 } };
    const p = planCornerPlacement({
      item: cab,
      corner: "north_west",
      room,
      objects: [],
      mount: "wall",
      elevation: 54,
      gap: 0,
      openings: [{ wall: "north", type: "window", offsetInches: 0, widthInches: 40, sillHeightInches: 40, heightInches: 40 }],
    });
    expect(p.ok).toBe(true);
    expect(p.x).toBeGreaterThanOrEqual(40);
  });
});

describe("corner tools end-to-end", () => {
  beforeEach(() => clearExecutionCache());

  it("add_catalog_object with corner places the plant in that corner", async () => {
    const { ctx, project } = makeLive();
    const res = await run("add_catalog_object", { catalogId: "decor-monstera", corner: "north_west" }, ctx);
    expect(res.success).toBe(true);
    const p = project.objects[0];
    expect(p.position.x).toBe(2);
    expect(p.position.z).toBe(2);
  });

  it("recovers the corner from the user's words when the model forgot it", async () => {
    const { ctx, project } = makeLive();
    const res = await run("add_catalog_object", { catalogId: "decor-plant-snake" }, ctx, "put a plant in the east north corner");
    expect(res.success).toBe(true);
    const p = project.objects[0];
    expect(p.position.z).toBe(2);
    expect(p.position.x + p.dimensions.width).toBe(168 - 2);
  });

  it("two items in the same corner never overlap", async () => {
    const { ctx, project } = makeLive();
    await run("add_catalog_object", { catalogId: "decor-monstera", corner: "south_west" }, ctx);
    await run("add_catalog_object", { catalogId: "decor-fiddle-leaf", corner: "south_west" }, ctx);
    expect(project.objects.length).toBe(2);
    noOverlaps(project.objects);
  });

  it("move_object with corner moves an existing item there", async () => {
    const { ctx, project } = makeLive();
    await run("add_catalog_object", { catalogId: "decor-monstera", placement: "center" }, ctx);
    const res = await run("move_object", { targetName: "Monstera Plant", corner: "south_east" }, ctx);
    expect(res.success).toBe(true);
    const p = project.objects[0];
    expect(p.position.x + p.dimensions.width).toBe(166);
    expect(p.position.z + p.dimensions.depth).toBe(142);
  });

  it("a dining set in a corner keeps its chairs inside the room near that corner", async () => {
    const { ctx, project } = makeLive();
    const res = await run("add_catalog_object", { catalogId: "dining-set-rect-6", corner: "north_west" }, ctx);
    expect(res.success).toBe(true);
    const table = project.objects.find((o: any) => /table/i.test(o.catalogId));
    expect(table.position.x).toBeLessThan(168 / 2);
    expect(table.position.z).toBeLessThan(144 / 2);
    for (const o of project.objects) {
      const r = rectOf(o);
      expect(r.x0).toBeGreaterThanOrEqual(0);
      expect(r.z0).toBeGreaterThanOrEqual(0);
      expect(r.x1).toBeLessThanOrEqual(168);
      expect(r.z1).toBeLessThanOrEqual(144);
    }
    noOverlaps(project.objects);
  });
});

// ── "Place the microwave in the north-east corner over the base cabinets" ──

const base = (id: string, x: number, z: number, width = 36, rotation = 0) => ({
  id,
  catalogId: `base-standard-${width}`,
  name: `Base Cabinet ${width}"`,
  category: "base_cabinet",
  position: { x, y: 0, z },
  rotation,
  dimensions: { width, height: 34.5, depth: 24 },
});

const micro = (p: any) => p.objects.find((o: any) => o.catalogId === "appliance-micro-30");
const MICRO_SAID = "place the microwave oven in the northeast corner over the base cabinets";

describe("counter items in a corner", () => {
  beforeEach(() => clearExecutionCache());

  it("corner + targetSurface puts the microwave flush on the counter in that corner", async () => {
    const { ctx, project } = makeLive([base("b1", 132, 0), base("b2", 96, 0)]);
    const res = await run("add_catalog_object", { catalogId: "appliance-micro-30", corner: "north_east", targetSurface: "countertop" }, ctx);
    expect(res.success).toBe(true);
    const m = micro(project);
    expect(m.position).toEqual({ x: 168 - 1 - 30, y: 34.5, z: 1 });
    expect(m.rotation).toBe(0);
  });

  it("works from the user's words alone (the model passed neither corner nor surface)", async () => {
    const { ctx, project } = makeLive([base("b1", 132, 0), base("b2", 96, 0)]);
    const res = await run("add_catalog_object", { catalogId: "appliance-micro-30" }, ctx, MICRO_SAID);
    expect(res.success).toBe(true);
    expect(micro(project).position).toEqual({ x: 137, y: 34.5, z: 1 });
  });

  it("works when the model passed only targetSurface (corner recovered from the words)", async () => {
    const { ctx, project } = makeLive([base("b1", 132, 0), base("b2", 0, 0)]);
    const res = await run("add_catalog_object", { catalogId: "appliance-micro-30", targetSurface: "countertop" }, ctx, MICRO_SAID);
    expect(res.success).toBe(true);
    expect(micro(project).position.x).toBe(137);
  });

  it("a corner alone never puts a microwave on the floor", async () => {
    const { ctx, project } = makeLive([base("b1", 132, 0)]);
    await run("add_catalog_object", { catalogId: "appliance-micro-30", corner: "north_east" }, ctx);
    expect(micro(project).position.y).toBe(34.5);
  });

  it("straddles two 24in cabinets when one is too narrow", async () => {
    const { ctx, project } = makeLive([base("b1", 144, 0, 24), base("b2", 120, 0, 24)]);
    const res = await run("add_catalog_object", { catalogId: "appliance-micro-30", corner: "north_east", targetSurface: "countertop" }, ctx);
    expect(res.success).toBe(true);
    const m = micro(project);
    expect(m.position).toEqual({ x: 137, y: 34.5, z: 1 });
  });

  it("follows an east-wall run and faces into the room", async () => {
    const { ctx, project } = makeLive([base("e1", 144, 0, 36, 270), base("e2", 144, 36, 36, 270)]);
    const res = await run("add_catalog_object", { catalogId: "appliance-micro-30", corner: "north_east", targetSurface: "countertop" }, ctx);
    expect(res.success).toBe(true);
    const m = micro(project);
    expect(m.rotation).toBe(270);
    expect(m.position.y).toBe(34.5);
    const r = rectOf(m);
    expect(r.x1).toBe(167);
    expect(r.z0).toBe(1);
  });

  it("avoids items already on the counter", async () => {
    const bowl = {
      id: "bowl",
      catalogId: "decor-fruit-bowl",
      name: "Fruit Bowl",
      category: "decor",
      renderType: "decor_fruit_bowl",
      position: { x: 150, y: 34.5, z: 2 },
      rotation: 0,
      dimensions: { width: 14, height: 6, depth: 14 },
    };
    const { ctx, project } = makeLive([base("b1", 132, 0), base("b2", 96, 0), bowl]);
    const res = await run("add_catalog_object", { catalogId: "appliance-micro-30", corner: "north_east", targetSurface: "countertop" }, ctx);
    expect(res.success).toBe(true);
    expect(rectsOverlap(rectOf(micro(project)), rectOf(bowl as any))).toBe(false);
    expect(micro(project).position.y).toBe(34.5);
  });

  it("fails honestly when there is no counter near that corner", async () => {
    const { ctx, project } = makeLive([base("b1", 0, 120)]);
    const res = await run("add_catalog_object", { catalogId: "appliance-micro-30", corner: "north_east", targetSurface: "countertop" }, ctx);
    expect(res.success).toBe(false);
    expect(res.message).toMatch(/north-east corner/);
    expect(micro(project)).toBeUndefined();
  });

  it("moves an existing microwave from the floor onto the corner counter", async () => {
    const floorMicro = {
      id: "m1",
      catalogId: "appliance-micro-30",
      name: 'Microwave 30"',
      category: "appliance",
      renderType: "appliance_microwave",
      position: { x: 60, y: 0, z: 60 },
      rotation: 0,
      dimensions: { width: 30, height: 17, depth: 16 },
    };
    const { ctx, project } = makeLive([base("b1", 132, 0), floorMicro]);
    const res = await run("move_object", { targetName: "microwave", corner: "north_east", targetSurface: "countertop" }, ctx);
    expect(res.success).toBe(true);
    expect(micro(project).position).toEqual({ x: 137, y: 34.5, z: 1 });
  });

  it("'upper cabinets over the base cabinets' still hang on the wall", async () => {
    const { ctx, project } = makeLive([base("b1", 132, 0)]);
    await run("add_catalog_object", { catalogId: "wall-standard-36", wall: "north" }, ctx, "add upper cabinets over the base cabinets");
    const upper = project.objects.find((o: any) => o.catalogId === "wall-standard-36");
    expect(upper.position.y).toBeGreaterThanOrEqual(54);
  });
});

describe("decor in a corner", () => {
  beforeEach(() => clearExecutionCache());

  it("a vase goes on the corner counter when there is one, otherwise stands in the corner", async () => {
    const withCounter = makeLive([base("b1", 132, 0)]);
    await run("add_catalog_object", { catalogId: "decor-vase-pampas", corner: "north_east" }, withCounter.ctx);
    expect(withCounter.project.objects.find((o: any) => o.catalogId === "decor-vase-pampas").position.y).toBe(34.5);

    const empty = makeLive();
    const res = await run("add_catalog_object", { catalogId: "decor-vase-pampas", corner: "north_east" }, empty.ctx);
    expect(res.success).toBe(true);
    const v = empty.project.objects[0];
    expect(v.position.y).toBe(0);
    expect(rectOf(v).x1).toBe(166);
  });

  it("tall plants are floor items, never counter items", async () => {
    const { ctx, project } = makeLive([base("b1", 132, 0)]);
    await run("add_catalog_object", { catalogId: "decor-fiddle-leaf", corner: "north_east" }, ctx);
    const tree = project.objects.find((o: any) => o.catalogId === "decor-fiddle-leaf");
    expect(tree.position.y).toBe(0);
    expect(rectsOverlap(rectOf(tree), rectOf(project.objects[0]))).toBe(false);
  });
});
