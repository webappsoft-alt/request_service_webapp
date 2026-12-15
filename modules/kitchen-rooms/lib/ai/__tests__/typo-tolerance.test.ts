import { describe, expect, it } from "vitest";
import { hasFuzzyWord, isNonRequest, isPureQuestion, removalNotRequested } from "../turn-guards";

describe("typo-tolerant guards", () => {
  it("treats misspelled commands as requests", () => {
    for (const t of ["increaeee the lenght by 4 ft?", "redcue teh widht by 2 fet?", "chnage the flor to herinbone?", "rotaet the island?"]) {
      expect(isNonRequest(t), t).toBe(false);
    }
  });

  it("still lets a real question through as a question", () => {
    expect(isPureQuestion("what is the length of the room?")).toBe(true);
    expect(isPureQuestion("which one is wider?")).toBe(true);
    expect(isPureQuestion("what is the width?")).toBe(true);
    expect(isPureQuestion("what did you change?")).toBe(true);
  });

  it("allows a deletion when the user misspelled delete/remove", () => {
    for (const t of ["delte the fridge", "remvoe the sink", "pls dleete the island", "erace the stools"]) {
      expect(removalNotRequested("delete_object", { targetName: "x" }, t), t).toBeNull();
    }
  });

  it("still refuses a deletion the user never asked for", () => {
    expect(removalNotRequested("delete_object", { targetName: "x" }, "clean up the wall designs")).not.toBeNull();
    expect(removalNotRequested("delete_object", { targetName: "x" }, "add a remote control holder")).not.toBeNull();
  });

  it("does not stretch short keywords into other words", () => {
    expect(hasFuzzyWord("put the plate there", ["place"])).toBe(false);
    expect(hasFuzzyWord("increased", ["increase"])).toBe(true);
  });
});
