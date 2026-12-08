import { describe, it, expect } from "vitest";
import { normalizeArchitecturalTranscript } from "@/modules/kitchen-rooms/lib/voice/transcript-normalizer";
import { findPlacedObject } from "@/modules/kitchen-rooms/lib/ai/action-registry";
import { CATALOG_ITEMS } from "@/modules/kitchen-rooms/types/catalog";

describe("Voice Agent Mispronunciation & Decor Selection", () => {
  it("normalizes speech slips and mispronunciations", () => {
    expect(normalizeArchitecturalTranscript("select the palnt")).toBe("select the plant");
    expect(normalizeArchitecturalTranscript("select that waze")).toBe("select that vase");
    expect(normalizeArchitecturalTranscript("show the chikney")).toBe("show the chimney hood");
    expect(normalizeArchitecturalTranscript("add mikrowave")).toBe("add microwave");
    expect(normalizeArchitecturalTranscript("change tabul color")).toBe("change table color");
    expect(normalizeArchitecturalTranscript("select the chaire")).toBe("select the chair");
  });

  it("selects decor items accurately by keywords or category", () => {
    const mockPlacedObjects = [
      {
        id: "cab-1",
        catalogId: "base-standard-36",
        name: "Base Cabinet 36\"",
        category: "base_cabinet",
        position: { x: 20, z: 0 },
      },
      {
        id: "decor-fig",
        catalogId: "decor-fiddle-leaf",
        name: "Fig Tree 60\"",
        category: "decor",
        position: { x: 10, z: 10 },
      },
      {
        id: "decor-v",
        catalogId: "decor-table-flowers",
        name: "Flower Vase",
        category: "decor",
        position: { x: 30, z: 30 },
      },
      {
        id: "decor-b",
        catalogId: "decor-fruit-bowl",
        name: "Fruit Bowl",
        category: "decor",
        position: { x: 40, z: 40 },
      },
      {
        id: "decor-sh",
        catalogId: "decor-wall-shelf",
        name: "Display Shelf 42\"",
        category: "decor",
        position: { x: 50, z: 50 },
      },
    ];

    expect(findPlacedObject("plant", mockPlacedObjects)?.id).toBe("decor-fig");
    expect(findPlacedObject("fig tree", mockPlacedObjects)?.id).toBe("decor-fig");
    expect(findPlacedObject("vase", mockPlacedObjects)?.id).toBe("decor-v");
    expect(findPlacedObject("fruit bowl", mockPlacedObjects)?.id).toBe("decor-b");
    expect(findPlacedObject("shelf", mockPlacedObjects)?.id).toBe("decor-sh");
  });

  it("verifies simplified clean item names across catalog", () => {
    const fridge = CATALOG_ITEMS.find((i) => i.id === "appliance-fridge-36");
    expect(fridge?.name).toBe("Refrigerator 36\"");

    const cooktop = CATALOG_ITEMS.find((i) => i.id === "appliance-range-36");
    expect(cooktop?.name).toBe("Induction Cooktop 36\"");

    const microwave = CATALOG_ITEMS.find((i) => i.id === "appliance-micro-30");
    expect(microwave?.name).toBe("Microwave 30\"");

    const vase = CATALOG_ITEMS.find((i) => i.id === "decor-table-flowers");
    expect(vase?.name).toBe("Flower Vase");

    const bowl = CATALOG_ITEMS.find((i) => i.id === "decor-fruit-bowl");
    expect(bowl?.name).toBe("Fruit Bowl");
  });
});

