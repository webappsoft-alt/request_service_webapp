import { describe, expect, it } from "vitest";
import { hasSpecificDesignTarget, isDesignGenerationRequest } from "../image-count";
import { isCapabilityQuestion } from "../turn-guards";

/** Mirrors the sidebar's rule for generating when the model only replied in words. */
const namesNewDesign = (t: string) => !isCapabilityQuestion(t) && hasSpecificDesignTarget(t) && isDesignGenerationRequest(t);

describe("design requests that name their subject", () => {
  it("generates furniture designs the catalog does not stock", () => {
    for (const t of ["please create sofa design", "design a reading chair", "generate a modern sofa", "create three bar stool designs"]) {
      expect(namesNewDesign(t), t).toBe(true);
    }
  });

  it("tolerates common typos in the request", () => {
    for (const t of ["please creat sofa design", "generate a sofa desing", "pls create a sofaa design"]) {
      expect(namesNewDesign(t), t).toBe(true);
    }
  });

  it("never generates for unnamed or off-topic subjects", () => {
    for (const t of ["can you generate an image?", "make me a design", "create something", "please generate a dress design for my mother", "create a poem"]) {
      expect(namesNewDesign(t), t).toBe(false);
    }
  });
});
