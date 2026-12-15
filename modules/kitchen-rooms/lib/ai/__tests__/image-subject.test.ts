import { describe, expect, it } from "vitest";
import { userNamedImageSubject } from "@/modules/kitchen-rooms/lib/ai/image-count";

describe("image generation needs a subject from the user", () => {
  it.each([
    "Can you generate an image?",
    "can you generate images",
    "generate something",
    "make me a design",
    "create an image of something nice",
    "something modern please",
    "",
  ])("asks first: %s", (userText) => {
    expect(userNamedImageSubject({ userText })).toBe(false);
  });

  it.each([
    "generate an American style ceiling",
    "create 3 door designs",
    "make a white quartz countertop",
    "generate a bar stool",
    "design two pendant lights",
    "an image of a cozy reading nook",
    "a modern kitchen",
    "generate wall art for the dining wall",
  ])("generates when the subject is named: %s", (userText) => {
    expect(userNamedImageSubject({ userText })).toBe(true);
  });

  it("'more options' refers to the open image", () => {
    expect(userNamedImageSubject({ userText: "show me more options", hasActiveImage: true })).toBe(true);
    expect(userNamedImageSubject({ userText: "more options", hasActiveImage: false })).toBe(false);
  });

  it("'yes' to a concrete suggestion counts, 'yes' to the question does not", () => {
    expect(
      userNamedImageSubject({
        userText: "yes please",
        recentTurns: [
          { sender: "user", text: "can you generate an image?" },
          { sender: "assistant", text: "Sure! Want me to create a marble countertop design?" },
          { sender: "user", text: "yes please" },
        ],
      }),
    ).toBe(true);
    expect(
      userNamedImageSubject({
        userText: "yes",
        recentTurns: [
          { sender: "user", text: "can you generate an image?" },
          { sender: "assistant", text: "Sure! What would you like me to create: a ceiling, a door or a countertop?" },
          { sender: "user", text: "yes" },
        ],
      }),
    ).toBe(false);
  });
});
