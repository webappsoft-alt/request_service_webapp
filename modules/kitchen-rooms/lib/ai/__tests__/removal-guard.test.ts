/**
 * The assistant must never remove the user's items unless their own words ask
 * for it ("create some wall designs" once deleted the wall cabinets).
 */
import { describe, it, expect } from "vitest";
import { removalNotRequested } from "../turn-guards";
import { recognizeIntent } from "../intent/recognizer";
import { createAgentContextManager } from "../context/agent-context";

describe("removalNotRequested", () => {
  it.each([
    "create some wall designs",
    "show me wall designs",
    "add brick to the walls",
    "make the kitchen modern",
    "add upper cabinets on the north wall",
  ])("blocks delete_object for %j", (text) => {
    expect(removalNotRequested("delete_object", { category: "wall_cabinet" }, text)).toMatch(/^NOT EXECUTED/);
  });

  it.each([
    "remove the wall cabinets",
    "delete the fridge",
    "get rid of the island",
    "take the chairs out",
    "I don't want the upper cabinets",
    "clear the north wall",
    "replace the sink with a double sink",
  ])("allows delete_object for %j", (text) => {
    expect(removalNotRequested("delete_object", {}, text)).toBeNull();
  });

  it("blocks replacing the layout with a template unless asked", () => {
    expect(removalNotRequested("apply_template", { replaceExisting: true }, "create some wall designs")).toMatch(/^NOT EXECUTED/);
    expect(removalNotRequested("apply_template", { replaceExisting: true }, "apply the L island template")).toBeNull();
    expect(removalNotRequested("apply_template", { replaceExisting: true }, "start over with a new kitchen")).toBeNull();
  });

  it("never blocks non-removing tools or unknown words", () => {
    expect(removalNotRequested("apply_materials_palette", {}, "create some wall designs")).toBeNull();
    expect(removalNotRequested("delete_object", {}, "")).toBeNull();
  });
});

describe("wall design requests never plan a removal", () => {
  it.each(["create some wall designs", "show wall designs", "make some wall designs"])("%j", (text) => {
    const intent = recognizeIntent(text, createAgentContextManager(), [
      { id: "w1", name: "Wall Cabinet", category: "wall_cabinet", position: { x: 20, y: 54, z: 6 } },
    ] as any);
    const tools = intent.type === "tool_plan" ? intent.steps.map((s) => s.tool) : [];
    expect(tools).not.toContain("delete_object");
    expect(tools).not.toContain("clear_room");
  });
});
