import { describe, expect, it } from "vitest";
import { projectThemeSummary } from "../project-theme";
import type { MaterialPalette } from "@/modules/kitchen-rooms/types/design";

describe("projectThemeSummary", () => {
  it("returns undefined without a palette", () => {
    expect(projectThemeSummary(undefined)).toBeUndefined();
  });

  it("names the walls, cabinets and floor with their colours", () => {
    const m = {
      wallPaint: { id: "w", name: "brick", color: "#002f5e", design: "brick" },
      cabinetFinish: { id: "c", name: "Warm White", color: "#F8F7F2", type: "paint" },
      flooring: { id: "f", name: "Light Oak", color: "#D8C2A7", material: "hardwood_oak" },
    } as unknown as MaterialPalette;
    const t = projectThemeSummary(m)!;
    expect(t).toContain("walls: brick brick #002f5e");
    expect(t).toContain("cabinets: Warm White #F8F7F2 (paint)");
    expect(t).toContain("floor: Light Oak hardwood oak #D8C2A7");
    expect(t.length).toBeLessThanOrEqual(800);
  });
});
