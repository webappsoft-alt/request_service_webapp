/**
 * "Place a chimney in the north wall right in the center, and the remaining
 * area of the north wall must be covered with the upper wall cabinets" was
 * refused because the transcriber wrote "Please, place ..." (comma).
 */
import { describe, it, expect } from "vitest";
import { voiceToolNotAuthorized } from "@/modules/kitchen-rooms/lib/ai/turn-guards";
import { normalizeArchitecturalTranscript } from "@/modules/kitchen-rooms/lib/voice/transcript-normalizer";
import { SERVER_TURN_DETECTION } from "@/modules/kitchen-rooms/lib/voice/barge-in";

const CHIMNEY =
  "Please, place a chimney in the north wall right in the center, and the remaining area of the north wall must be covered with the upper wall cabinets.";

describe("voice compound requests", () => {
  it("authorizes both placements of the chimney + upper cabinets request", () => {
    expect(voiceToolNotAuthorized("add_catalog_object", CHIMNEY, { catalogId: "appliance-hood-36" })).toBeNull();
    expect(
      voiceToolNotAuthorized("add_catalog_object", CHIMNEY, { catalogId: "wall-standard-36", fillWall: true }),
    ).toBeNull();
  });

  it("accepts punctuation after polite fillers", () => {
    for (const t of ["Okay, add a sink.", "Please. Put a fridge on the south wall", "Luma, place a window"]) {
      expect(voiceToolNotAuthorized("add_catalog_object", t)).toBeNull();
    }
  });

  it("accepts fill / cover phrasing", () => {
    expect(voiceToolNotAuthorized("add_catalog_object", "Fill the north wall with upper cabinets")).toBeNull();
    expect(voiceToolNotAuthorized("add_catalog_object", "Cover the east wall with base cabinets")).toBeNull();
  });

  it("still refuses questions and hypotheticals", () => {
    expect(voiceToolNotAuthorized("add_catalog_object", "What if we place a chimney on the north wall?")).not.toBeNull();
    expect(voiceToolNotAuthorized("add_catalog_object", "Should I add upper cabinets?")).not.toBeNull();
  });
});

describe("wall mishearings", () => {
  it.each([
    ["put a fridge on the north all", "put a fridge on the north wall"],
    ["fill the east hall with cabinets", "fill the east wall with cabinets"],
    ["add upper all cabinets", "add upper cabinets"],
    ["add upper wall cabinets", "add upper cabinets"],
    ["cover the all with tiles", "cover the wall with tiles"],
    ["add a cabin it on the south wall", "add a cabinet on the south wall"],
    ["place a chimny in the center", "place a chimney in the center"],
  ])("%s", (heard, fixed) => {
    expect(normalizeArchitecturalTranscript(heard)).toBe(fixed);
  });

  it.each([
    "remove all cabinets",
    "is that all",
    "this whole kitchen looks great",
    "move them all the way to the left",
    "put it back all the way",
  ])("leaves real 'all' untouched: %s", (t) => {
    expect(normalizeArchitecturalTranscript(t)).toBe(t);
  });
});

describe("turn detection", () => {
  it("ends the turn on meaning, not a fixed 1.5 s silence", () => {
    expect(SERVER_TURN_DETECTION.type).toBe("semantic_vad");
    expect(SERVER_TURN_DETECTION.create_response).toBe(false);
  });
});
