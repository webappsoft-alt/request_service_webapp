import { describe, it, expect } from "vitest";
import { createAgentContextManager } from "@/modules/kitchen-rooms/lib/ai/context/agent-context";

describe("AgentContextManager", () => {
  it("resolves pronoun references ('it', 'that') to last created/modified object", () => {
    const mgr = createAgentContextManager();
    const placed = [
      { id: "obj-1", name: 'Base Cabinet 36"', category: "base_cabinet" },
      { id: "obj-2", name: "French Door Refrigerator 36\"", category: "appliance" },
    ];

    mgr.setLastCreatedObject("obj-1", 'Base Cabinet 36"', "base_cabinet", "north");

    const ref = mgr.resolveObjectReference("move it to the south wall", placed);
    expect(ref?.id).toBe("obj-1");
  });

  it("prefers selectedObjectId over lastModifiedObject when active", () => {
    const mgr = createAgentContextManager();
    const placed = [
      { id: "obj-1", name: 'Base Cabinet 36"', category: "base_cabinet" },
      { id: "obj-2", name: 'Upper Cabinet 30"', category: "wall_cabinet" },
    ];

    mgr.setLastCreatedObject("obj-1", 'Base Cabinet 36"', "base_cabinet");
    mgr.setSelectedObject("obj-2", 'Upper Cabinet 30"');

    const ref = mgr.resolveObjectReference("delete it", placed);
    expect(ref?.id).toBe("obj-2");
  });

  it("uses an explicitly named painting instead of an unrelated selected cabinet", () => {
    const mgr = createAgentContextManager();
    const placed = [
      { id: "cab-1", name: 'Base Cabinet 36"', category: "base_cabinet" },
      { id: "art-1", name: 'Canvas Art 36"', category: "decor" },
    ];
    mgr.setSelectedObject("cab-1", 'Base Cabinet 36"');

    expect(mgr.resolveObjectReference("make the painting smaller", placed)?.id).toBe(
      "art-1",
    );
  });

  it("does not retarget a missing named item to the selected cabinet", () => {
    const mgr = createAgentContextManager();
    const placed = [
      { id: "cab-1", name: 'Base Cabinet 36"', category: "base_cabinet" },
    ];
    mgr.setSelectedObject("cab-1", 'Base Cabinet 36"');
    mgr.setLastCreatedObject("cab-1", 'Base Cabinet 36"', "base_cabinet");

    expect(mgr.resolveObjectReference("make the painting smaller", placed)).toBeNull();
  });

  it("tracks pending operations and clears cleanly", () => {
    const mgr = createAgentContextManager();
    mgr.setPendingOperation("add_catalog_object", { catalogId: "base-standard-36" }, ["wall"]);

    expect(mgr.getContext().pendingOperation?.tool).toBe("add_catalog_object");
    expect(mgr.getContext().pendingOperation?.missingFields).toEqual(["wall"]);

    mgr.clearPendingOperation();
    expect(mgr.getContext().pendingOperation).toBeNull();
  });

  it("caps conversation history and recent actions", () => {
    const mgr = createAgentContextManager();
    for (let i = 0; i < 25; i++) {
      mgr.addUserTurn(`command ${i}`);
    }
    expect(mgr.getContext().conversationHistory.length).toBe(20);
  });
});

