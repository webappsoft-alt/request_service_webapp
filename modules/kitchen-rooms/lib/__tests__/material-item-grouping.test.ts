import { describe, expect, it } from "vitest";
import { DesignObject } from "@/modules/kitchen-rooms/types/design";
import { groupMaterialObjects } from "@/modules/kitchen-rooms/lib/material-item-grouping";

function makeChair(
  id: string,
  name: string,
  finishColor = "#8b7355",
): DesignObject {
  return {
    id,
    catalogId: "dining-chair-modern",
    name,
    category: "furniture",
    subcategory: "chair",
    position: { x: 0, y: 0, z: 0 },
    rotation: 0,
    dimensions: { width: 18, height: 32, depth: 18 },
    finishColor,
  };
}

describe("groupMaterialObjects", () => {
  it("groups numbered chairs into one item with the summed quantity", () => {
    const chairs = [
      makeChair("chair-1", "American Dining Chair 1"),
      makeChair("chair-4", "American Dining Chair 4"),
      makeChair("chair-2", "American Dining Chair 2"),
      makeChair("chair-5", "American Dining Chair 5"),
      makeChair("chair-3", "American Dining Chair 3"),
    ];

    const grouped = groupMaterialObjects(chairs);

    expect(grouped).toHaveLength(1);
    expect(grouped[0]).toMatchObject({
      count: 5,
      objectIds: ["chair-1", "chair-4", "chair-2", "chair-5", "chair-3"],
      obj: { name: "American Dining Chair" },
    });
  });

  it("keeps chairs with different finishes in separate groups", () => {
    const grouped = groupMaterialObjects([
      makeChair("chair-1", "American Dining Chair 1"),
      makeChair("chair-2", "American Dining Chair 2", "#222222"),
    ]);

    expect(grouped).toHaveLength(2);
    expect(grouped.map(({ count }) => count)).toEqual([1, 1]);
  });
});
