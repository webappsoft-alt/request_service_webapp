import { describe, it, expect } from "vitest";
import { getRoomDesignSignature } from "@/modules/kitchen-rooms/context/project-context";
import { ProjectDesign } from "@/modules/kitchen-rooms/types/design";

describe("API Deduplication & Signature diffing", () => {
  const sampleProject: ProjectDesign = {
    id: "proj-test-123",
    name: "Master Suite",
    clientName: "John Doe",
    clientEmail: "john@example.com",
    roomType: "kitchen",
    revision: 1,
    status: "draft",
    dimensions: {
      widthInches: 168,
      lengthInches: 144,
      heightInches: 108,
      layoutType: "custom",
      activeWalls: { north: true, south: true, east: true, west: true },
    },
    objects: [
      {
        id: "obj-1",
        catalogId: "base-standard-36",
        name: "Base Cabinet 36",
        category: "base_cabinet",
        position: { x: 10, y: 0, z: 20 },
        rotation: 0,
        dimensions: { width: 36, height: 34.5, depth: 24 },
      },
    ],
    openings: [],
    materials: {} as any,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  it("produces identical signature for unchanged state (preventing redundant /room calls)", () => {
    const sig1 = getRoomDesignSignature(sampleProject);
    const cloned = JSON.parse(JSON.stringify(sampleProject));
    const sig2 = getRoomDesignSignature(cloned);

    expect(sig1).toBe(sig2);
  });

  it("detects object movement and produces new signature", () => {
    const sigOriginal = getRoomDesignSignature(sampleProject);
    const modified: ProjectDesign = {
      ...sampleProject,
      objects: [
        {
          ...sampleProject.objects[0],
          position: { x: 50, y: 0, z: 20 },
        },
      ],
    };
    const sigModified = getRoomDesignSignature(modified);

    expect(sigOriginal).not.toBe(sigModified);
  });

  it("detects dimension changes and produces new signature", () => {
    const sigOriginal = getRoomDesignSignature(sampleProject);
    const modified: ProjectDesign = {
      ...sampleProject,
      dimensions: {
        ...sampleProject.dimensions,
        widthInches: 192,
      },
    };
    const sigModified = getRoomDesignSignature(modified);

    expect(sigOriginal).not.toBe(sigModified);
  });
});

