import { describe, expect, it } from "vitest";
import { parsePlan } from "@/modules/kitchen-rooms/lib/ai/orchestration/planner";

describe("compound kitchen voice plans", () => {
  it("splits cabinets, a door, and a window into separate placements", () => {
    const steps = parsePlan("Add cabinets and a door as well as a window");
    expect(steps.map((s) => `${s.tool}:${String(s.args.type || s.args.catalogId)}`)).toEqual([
      "add_catalog_object:base-standard-36",
      "add_wall_opening:door",
      "add_wall_opening:window",
    ]);
  });

  it("places a refrigerator from ESL phrasing onto the named wall", () => {
    const steps = parsePlan("Now I want that place a refrigerator in the south wall");
    expect(steps).toHaveLength(1);
    expect(steps[0]).toMatchObject({
      tool: "add_catalog_object",
      args: { catalogId: "appliance-fridge-36", wall: "south" },
    });
  });

  it("does not treat browsing doors as placing a door", () => {
    expect(parsePlan("Show me the doors")).toEqual([]);
  });
});
