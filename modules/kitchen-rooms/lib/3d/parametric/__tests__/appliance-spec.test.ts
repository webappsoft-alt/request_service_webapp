import { describe, expect, it } from "vitest";
import { CATALOG_ITEMS } from "@/modules/kitchen-rooms/types/catalog";
import {
  applianceCatalogItem,
  applianceSpecJsonSchema,
  hasExplicitWaterDispenserRequest,
  isApplianceItemType,
  sanitizeApplianceSpec,
} from "../appliance-spec";

describe("appliance spec", () => {
  it("requires the image analysis to identify finish material and dispenser presence", () => {
    expect(applianceSpecJsonSchema()).toMatchObject({
      required: expect.arrayContaining(["finishMaterial", "hasWaterDispenser"]),
    });
  });

  it("adds a dispenser only when the user explicitly requests one", () => {
    expect(hasExplicitWaterDispenserRequest("Show me a refrigerator")).toBe(false);
    expect(hasExplicitWaterDispenserRequest("Show me a refrigerator with a water dispenser")).toBe(true);
    expect(hasExplicitWaterDispenserRequest("Show me a refrigerator without a dispenser")).toBe(false);
    expect(CATALOG_ITEMS.find((item) => item.id === "appliance-fridge-36")?.waterDispenserRequested).toBe(true);
  });

  it("sanitizes values to what the builders render", () => {
    const s = sanitizeApplianceSpec({ appliance: "microwave", name: "Black Micro", finishColor: "#1F2023", hardwareFinish: "matte_black", style: "french_door", width: 90 })!;
    expect(s).toEqual({ appliance: "microwave", name: "Black Micro", finishColor: "#1f2023", hardwareFinish: "matte_black", style: "standard", width: 36, hasWaterDispenser: false });
    expect(sanitizeApplianceSpec({ appliance: "toaster" })).toBeUndefined();
    expect(sanitizeApplianceSpec({ appliance: "refrigerator", finishColor: "red" })!.finishColor).toBe("#c0c4c8");
    expect(sanitizeApplianceSpec({ appliance: "refrigerator" })!.hasWaterDispenser).toBe(false);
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

  it("preserves an explicitly absent refrigerator dispenser through placement", () => {
    const spec = sanitizeApplianceSpec({
      appliance: "refrigerator",
      name: "French Door Refrigerator",
      finishColor: "#c0c8ad",
      hardwareFinish: "brass",
      finishMaterial: "stainless_steel",
      style: "french_door",
      width: 36,
      hasWaterDispenser: false,
    })!;
    const item = applianceCatalogItem(spec, CATALOG_ITEMS)!;
    expect(item.hasWaterDispenser).toBe(false);
    expect(item.waterDispenserRequested).toBe(false);
    expect(spec.finishColor).toBe("#dae2ed");
    expect(item.applianceFinish).toBe("stainless_steel");
  });

  it("recognises appliance item types", () => {
    expect(isApplianceItemType("Appliance")).toBe(true);
    expect(isApplianceItemType("Range hood")).toBe(true);
    expect(isApplianceItemType("Decor")).toBe(false);
    expect(isApplianceItemType("Base cabinet")).toBe(false);
  });
});
