import { describe, expect, it } from "vitest";
import { CATALOG_ITEMS } from "@/modules/kitchen-rooms/types/catalog";
import { applianceCatalogItem, isApplianceItemType, sanitizeApplianceSpec } from "../appliance-spec";

describe("appliance spec", () => {
  it("sanitizes values to what the builders render", () => {
    const s = sanitizeApplianceSpec({ appliance: "microwave", name: "Black Micro", finishColor: "#1F2023", hardwareFinish: "matte_black", style: "french_door", width: 90 })!;
    expect(s).toEqual({ appliance: "microwave", name: "Black Micro", finishColor: "#1f2023", hardwareFinish: "matte_black", style: "standard", width: 36 });
    expect(sanitizeApplianceSpec({ appliance: "toaster" })).toBeUndefined();
    expect(sanitizeApplianceSpec({ appliance: "refrigerator", finishColor: "red" })!.finishColor).toBe("#c0c4c8");
  });

  it("maps to the catalog appliance with the finish", () => {
    const spec = sanitizeApplianceSpec({ appliance: "microwave", name: "Matte Black Microwave", finishColor: "#1f2023", hardwareFinish: "brass", style: "standard", width: 30 })!;
    const item = applianceCatalogItem(spec, CATALOG_ITEMS)!;
    expect(item.id).toBe("appliance-micro-30");
    expect(item.name).toBe("Matte Black Microwave");
    expect(item.finishColor).toBe("#1f2023");
    expect((item as any).hardwareFinish).toBe("brass");
    expect((item as any).applianceStyle).toBeUndefined();
    const hood = applianceCatalogItem(sanitizeApplianceSpec({ appliance: "range_hood", name: "Wood Hood", finishColor: "#854d0e", hardwareFinish: "stainless", style: "rustic_wood_hood", width: 36 })!, CATALOG_ITEMS)!;
    expect(hood.id).toBe("appliance-hood-36");
    expect((hood as any).applianceStyle).toBe("rustic_wood_hood");
  });

  it("recognises appliance item types", () => {
    expect(isApplianceItemType("Appliance")).toBe(true);
    expect(isApplianceItemType("Range hood")).toBe(true);
    expect(isApplianceItemType("Decor")).toBe(false);
    expect(isApplianceItemType("Base cabinet")).toBe(false);
  });
});
