import { describe, expect, it } from "vitest";
import { COMMAND_ACCURACY_RULES } from "@/modules/kitchen-rooms/lib/ai/prompt-rules";
import { hasRealWords } from "@/modules/kitchen-rooms/lib/voice/barge-in";
import { isWhisperHallucination } from "@/modules/kitchen-rooms/lib/voice/transcript-normalizer";
import { removalNotRequested } from "@/modules/kitchen-rooms/lib/ai/turn-guards";

describe("multilingual assistant", () => {
  it("prompt answers in the user's language instead of refusing", () => {
    expect(COMMAND_ACCURACY_RULES).not.toMatch(/only help in English/i);
    expect(COMMAND_ACCURACY_RULES).not.toMatch(/Reply ONLY in American English/i);
    expect(COMMAND_ACCURACY_RULES).toMatch(/Reply in the language of the user's latest message/);
    // Broken English is still English and gets a real answer.
    expect(COMMAND_ACCURACY_RULES).toMatch(/Imperfect grammar/);
    // Tool arguments never get translated.
    expect(COMMAND_ACCURACY_RULES).toMatch(/catalog ids and enum values always stay exactly as defined/);
  });

  it.each([
    "کچن میں الماری لگائیں",
    "रसोई में अलमारी लगाओ",
    "给我看椅子",
    "покажи стулья",
    "quiero una cocina moderna",
    "can you please what is day today is",
  ])("speech in any script counts as real words: %s", (text) => {
    expect(hasRealWords(text)).toBe(true);
  });

  it.each(["um", "...", "ご視聴ありがとうございました", "Subtítulos realizados por la comunidad de Amara.org", "Продолжение следует..."])(
    "silence hallucinations in any language are dropped: %s",
    (text) => {
      expect(hasRealWords(text)).toBe(false);
    },
  );

  it("keeps the English hallucination filter", () => {
    expect(isWhisperHallucination("Thank you for watching!")).toBe(true);
    expect(isWhisperHallucination("add a fridge")).toBe(false);
  });

  it.each(["fridge hata do", "quita la nevera", "supprime la chaise", "فریج ہٹا دو"])(
    "removal requests in other languages are allowed: %s",
    (text) => {
      expect(removalNotRequested("delete_object", {}, text)).toBeNull();
    },
  );

  it("still refuses a removal nobody asked for", () => {
    expect(removalNotRequested("delete_object", {}, "create some wall designs")).toMatch(/NOT EXECUTED/);
  });
});
