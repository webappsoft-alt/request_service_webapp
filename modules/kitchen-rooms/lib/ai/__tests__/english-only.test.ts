import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { ENGLISH_ONLY_REPLY, isNonEnglish } from "@/modules/kitchen-rooms/lib/ai/english-only";
import { COMMAND_ACCURACY_RULES } from "@/modules/kitchen-rooms/lib/ai/prompt-rules";

// Real requests the assistant must keep handling, including speech-to-text
// slips and design names borrowed from other languages.
const ENGLISH = [
  "add wall cabinets and base cabinets on the north wall",
  "show chairs",
  "generate 3 door designs",
  "apply option 2",
  "make the countertops calacatta gold",
  "put hering bone flooring",
  "add a casninet next to the fridge",
  "add for walls",
  "make it Japandi style with terrazzo floors",
  "what's the price per square foot for quartz",
  "Here are three door designs, which one do you like?",
  "I'm RS Remodeling AI. How can I help with your kitchen today?",
  "undo",
  "yes",
  "ok",
  "36",
  "base-standard-36",
  "",
  "can you please what is day today is",
  "what day is today",
  "move the island 2 feet east",
  "a la carte style dining table please",
];

const OTHER_LANGUAGES = [
  "cocina con gabinetes blancos por favor",
  "quiero una cocina moderna",
  "je voudrais une cuisine avec des placards blancs",
  "ich möchte eine Küche mit weißen Schränken, bitte",
  "kitchen mein cabinet lagao",
  "mujhe chairs dikhao",
  "aap kaise ho bhai",
  "کچن میں الماری لگائیں",
  "रसोई में अलमारी लगाओ",
  "покажи стулья",
  "给我看椅子",
  "Claro, aquí tienes tres diseños de puertas para la cocina.",
  "Bilkul, yeh rahe aap ke liye teen door designs, kaunsa acha hai?",
];

describe("English-only check", () => {
  it.each(ENGLISH)("lets English through: %s", (text) => {
    expect(isNonEnglish(text)).toBe(false);
  });

  it.each(OTHER_LANGUAGES)("blocks another language: %s", (text) => {
    expect(isNonEnglish(text)).toBe(true);
  });

  it("the fallback reply is itself English", () => {
    expect(isNonEnglish(ENGLISH_ONLY_REPLY)).toBe(false);
  });
});

describe("assistant prompt rules", () => {
  it("make English the only language and require careful listening", () => {
    expect(COMMAND_ACCURACY_RULES).toMatch(/LANGUAGE \(ABSOLUTE/);
    expect(COMMAND_ACCURACY_RULES).toContain(ENGLISH_ONLY_REPLY);
    expect(COMMAND_ACCURACY_RULES).toContain("Poor grammar, spelling mistakes, speech-to-text errors");
    expect(COMMAND_ACCURACY_RULES).toContain("If the language is uncertain");
    expect(COMMAND_ACCURACY_RULES).toContain("not for an image");
    expect(COMMAND_ACCURACY_RULES).toMatch(/LISTENING & UNDERSTANDING/);
    expect(COMMAND_ACCURACY_RULES).toMatch(/CONVERSATIONAL INTENT & LISTENING/);
    expect(COMMAND_ACCURACY_RULES).toMatch(/Never execute just because a design word was mentioned/);
    expect(COMMAND_ACCURACY_RULES).toMatch(/a named object in the user's latest request always takes precedence/i);
    expect(COMMAND_ACCURACY_RULES).toMatch(/a category-level cabinet style request updates every cabinet of that type/i);
    expect(COMMAND_ACCURACY_RULES).toMatch(/Once the user's turn is finalized, respond immediately/);
  });

  it("backend and web copies of the checker and rules stay identical", () => {
    const root = path.resolve(process.cwd(), "..");
    const strip = (s: string) => s.replace(/^.*Keep in sync with.*$/m, "");
    const read = (p: string) => fs.readFileSync(path.join(root, p), "utf8").replace(/\r\n/g, "\n");
    expect(strip(read("web/modules/kitchen-rooms/lib/ai/english-only.ts"))).toBe(
      strip(read("backend/src/modules/kitchenRooms/lib/ai/english-only.ts")),
    );
    const block = (s: string) => s.slice(s.indexOf("LANGUAGE (ABSOLUTE"), s.indexOf("COMMAND ACCURACY RULES (HIGHEST"));
    expect(block(read("web/modules/kitchen-rooms/lib/ai/prompt-rules.ts"))).toBe(
      block(read("backend/src/modules/kitchenRooms/lib/ai/prompt-rules.ts")),
    );
  });
});
