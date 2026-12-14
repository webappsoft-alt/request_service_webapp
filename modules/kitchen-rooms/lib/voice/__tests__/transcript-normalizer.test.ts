import { describe, expect, it } from "vitest";
import { normalizeArchitecturalTranscript } from "@/modules/kitchen-rooms/lib/voice/transcript-normalizer";

describe("architectural transcript normalization", () => {
  it("preserves ambiguous category words and negation", () => {
    expect(normalizeArchitecturalTranscript("Show me world designs.")).toBe(
      "Show me world designs.",
    );
    expect(normalizeArchitecturalTranscript("Do not add floor designs.")).toBe(
      "Do not add floor designs.",
    );
  });

  it("continues correcting clear spelling and phonetic slips", () => {
    expect(normalizeArchitecturalTranscript("Show me the casninet.")).toBe(
      "Show me the cabinet.",
    );
    expect(
      normalizeArchitecturalTranscript(
        "Now I want that place a refrigerator in the south wall.",
      ),
    ).toBe("Now I want to place a refrigerator on the south wall.");
  });
});
