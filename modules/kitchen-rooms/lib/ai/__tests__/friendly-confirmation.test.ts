import { describe, expect, it } from "vitest";
import { friendlyConfirmation } from "@/modules/kitchen-rooms/lib/ai/receipt";

describe("friendlyConfirmation", () => {
  it("names the real change instead of a bare Done", () => {
    const text = friendlyConfirmation([{ ok: true, text: "Added Chimney Hood centered on the North wall." }], 0);
    expect(text).toBe("All set! I added Chimney Hood centered on the North wall. Anything else you'd like to change?");
  });

  it("joins several changes naturally", () => {
    const text = friendlyConfirmation(
      [
        { ok: true, text: "Added Chimney Hood on the North wall." },
        { ok: true, text: "Placed 4 upper cabinets on the North wall." },
      ],
      0,
    );
    expect(text).toContain("I added Chimney Hood on the North wall and placed 4 upper cabinets on the North wall.");
  });

  it("ignores failures and returns empty when nothing changed", () => {
    expect(friendlyConfirmation([{ ok: false, text: "Couldn't place it." }])).toBe("");
    expect(friendlyConfirmation([])).toBe("");
  });
});
