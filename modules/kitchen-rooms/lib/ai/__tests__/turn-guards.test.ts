import { describe, expect, it } from "vitest";
import {
  sanitizeToolResultForModel,
  voiceToolNotAuthorized,
} from "@/modules/kitchen-rooms/lib/ai/turn-guards";

describe("voice tool authorization", () => {
  it("allows explicit commands and polite direct requests", () => {
    expect(
      voiceToolNotAuthorized("show_catalog_shelf", "Show me cabinet designs.", {
        category: "base_cabinets",
      }),
    ).toBeNull();
    expect(voiceToolNotAuthorized("move_object", "Could you move the island north?")).toBeNull();
    expect(voiceToolNotAuthorized("add_catalog_object", "I want to add a microwave.")).toBeNull();
    expect(
      voiceToolNotAuthorized(
        "add_catalog_object",
        'Now I want that place a refrigerator in the south wall.',
      ),
    ).toBeNull();
    expect(
      voiceToolNotAuthorized("add_catalog_object", "I want a refrigerator on the south wall."),
    ).toBeNull();
    expect(
      voiceToolNotAuthorized("add_wall_opening", "Add cabinets and a door as well as a window."),
    ).toBeNull();
    expect(voiceToolNotAuthorized("generate_design_image", "Please generate a wall design.")).toBeNull();
  });

  it("allows direct catalog availability questions without authorizing room changes", () => {
    expect(
      voiceToolNotAuthorized("show_catalog_shelf", "What wall designs are available?", {
        category: "wall_designs",
      }),
    ).toBeNull();
    expect(voiceToolNotAuthorized("add_catalog_object", "What wall designs are available?")).toMatch(
      /do not explicitly request this room change/,
    );
  });

  it.each([
    "What cabinet would look good here?",
    "What if we move the island?",
    "I'm thinking about changing the wall color.",
    "Do you think we should add a cabinet?",
    "Which microwave should I add?",
  ])("rejects advice and hypothetical text as authorization: %s", (text) => {
    expect(voiceToolNotAuthorized("add_catalog_object", text)).not.toBeNull();
  });

  it("does not turn a request to browse designs into image generation", () => {
    expect(voiceToolNotAuthorized("generate_design_image", "Show me cabinet designs.")).toMatch(
      /did not explicitly ask to generate an image/,
    );
  });

  it("only treats image-edit wording as authorized when editing the active image", () => {
    expect(voiceToolNotAuthorized("generate_design_image", "Change it to a darker blue.")).not.toBeNull();
    expect(
      voiceToolNotAuthorized("generate_design_image", "Change it to a darker blue.", {
        editPrevious: true,
      }),
    ).toBeNull();
  });

  it("refuses to infer a catalog category from ambiguous speech", () => {
    expect(
      voiceToolNotAuthorized("show_catalog_shelf", "Show me world designs.", {
        category: "wall_designs",
      }),
    ).toMatch(/transcript is ambiguous/);
    expect(
      voiceToolNotAuthorized("show_catalog_shelf", "Show me wall designs.", {
        category: "wall_designs",
      }),
    ).toBeNull();
    expect(
      voiceToolNotAuthorized("show_catalog_shelf", "Show me wall designs.", {
        category: "wall_colors",
      }),
    ).toMatch(/category does not match the user's words/);
  });

  it("does not interpret an uncertain phrase as a room action", () => {
    expect(voiceToolNotAuthorized("add_catalog_object", "Add for boys.")).toMatch(
      /transcript is ambiguous/,
    );
    expect(
      voiceToolNotAuthorized("show_catalog_shelf", "Show me upper cabinets.", {
        category: "base_cabinets",
      }),
    ).toMatch(/category does not match the user's words/);
  });

  it("does not authorize a different room operation just because another action was requested", () => {
    expect(voiceToolNotAuthorized("customize_object", "Add a cabinet.")).not.toBeNull();
    expect(voiceToolNotAuthorized("delete_object", "Move the island north.")).not.toBeNull();
  });

  it("rejects missing and unrelated current-turn transcripts", () => {
    expect(voiceToolNotAuthorized("move_object", null)).toMatch(/current request is unavailable/);
    expect(voiceToolNotAuthorized("move_object", "What is your name?")).not.toBeNull();
  });

  it("rewrites internal refusals so the user never hears NOT EXECUTED", () => {
    const sanitized = sanitizeToolResultForModel({
      success: false,
      skipped: true,
      message:
        'NOT EXECUTED: the user\'s words "Now I want that place a refrigerator" do not explicitly request this room change.',
    });
    expect(String(sanitized.message)).not.toMatch(/NOT EXECUTED/i);
    expect(String(sanitized.message)).toMatch(/clarifying question/i);
  });
});
