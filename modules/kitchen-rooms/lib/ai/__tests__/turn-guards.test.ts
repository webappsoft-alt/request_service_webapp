import { describe, expect, it } from "vitest";
import {
  isImageEditRequest,
  isCapabilityQuestion,
  isNonRequest,
  isPureQuestion,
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

  it("lets questions browse the catalog but never change the room", () => {
    expect(
      voiceToolNotAuthorized("show_catalog_shelf", "What wall designs are available?", {
        category: "wall_designs",
      }),
    ).toBeNull();
    expect(voiceToolNotAuthorized("add_catalog_object", "What wall designs are available?")).toMatch(
      /did not ask for a change/,
    );
  });

  it("recognizes a broken-grammar current-day question as a question, not a room command", () => {
    const text = "can you please what is day today is";
    expect(isNonRequest(text)).toBe(true);
    expect(isPureQuestion(text)).toBe(true);
    expect(voiceToolNotAuthorized("add_catalog_object", text)).toMatch(
      /did not ask for a change/,
    );
  });

  it("treats a generation capability question as a question, not permission to generate", () => {
    const text = "can you able to generate new designs for me";
    expect(isCapabilityQuestion(text)).toBe(true);
    expect(isCapabilityQuestion("Can you tell me what you can generate?")).toBe(true);
    expect(isNonRequest(text)).toBe(true);
    expect(isPureQuestion(text)).toBe(true);
    expect(voiceToolNotAuthorized("generate_design_image", text)).toMatch(
      /did not ask for a change/,
    );
    expect(isCapabilityQuestion("Please generate three door designs")).toBe(false);
  });

  it.each([
    "What cabinet would look good here?",
    "What if we move the island?",
    "I'm thinking about changing the wall color.",
    "Do you think we should add a cabinet?",
    "Which microwave should I add?",
    "Should we put the fridge on the east wall?",
    "Don't add anything yet, just tell me what would fit on the north wall.",
    "Can you tell me what's on the north wall?",
    "What did you just add?",
  ])("rejects advice, hypotheticals and negations as authorization: %s", (text) => {
    expect(voiceToolNotAuthorized("add_catalog_object", text)).not.toBeNull();
  });

  it.each([
    "Please, place a chimney in the north wall right in the center, and the remaining area of the north wall must be covered with the upper wall cabinets.",
    "chimney on the north wall, uppers on both sides of it",
    "can you chuck a dishwasher over on the south side",
    "Okay. Fridge goes on the right wall.",
    "How about adding an island?",
    "Wait, put it on the south wall instead.",
    "Add a sink?",
    "Luma, two upper cabinets on the west wall",
    "the north wall needs upper cabinets",
    "cancel the last change",
  ])("never refuses a real request, however it is phrased: %s", (text) => {
    expect(voiceToolNotAuthorized("add_catalog_object", text)).toBeNull();
    expect(isNonRequest(text)).toBe(false);
  });

  it("leaves catalog category choice to the model (no keyword matching)", () => {
    expect(
      voiceToolNotAuthorized("show_catalog_shelf", "Show me upper cabinets.", { category: "wall_cabinets" }),
    ).toBeNull();
    expect(
      voiceToolNotAuthorized("show_catalog_shelf", "Show me the world designs.", { category: "wall_designs" }),
    ).toBeNull();
  });

  it("recognizes image-edit instructions separately from room requests", () => {
    expect(isImageEditRequest("Change it to a darker blue.")).toBe(true);
    expect(isImageEditRequest("Please generate a wall design.")).toBe(true);
    expect(isImageEditRequest("Could you make the beams darker?")).toBe(true);
    expect(isImageEditRequest("Add a sink on the north wall.")).toBe(false);
    expect(isImageEditRequest("Show me cabinet designs.")).toBe(false);
    expect(isImageEditRequest("What if we change it?")).toBe(false);
  });

  it("still blocks deletions the user never asked for", () => {
    expect(voiceToolNotAuthorized("delete_object", "Move the island north.")).not.toBeNull();
    expect(voiceToolNotAuthorized("delete_object", "create some wall designs")).not.toBeNull();
    expect(voiceToolNotAuthorized("delete_object", "get rid of the fridge")).toBeNull();
    expect(voiceToolNotAuthorized("delete_object", "ditch the island")).toBeNull();
    expect(voiceToolNotAuthorized("delete_object", "I don't want the island anymore")).toBeNull();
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
