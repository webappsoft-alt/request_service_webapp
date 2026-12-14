import { describe, expect, it } from "vitest";
import { selectGeneratedDesigns } from "@/modules/kitchen-rooms/components/studio/luma-voice/voice-design-gallery";
import type {
  CaptionTurn,
  GeneratedChatImage,
} from "@/modules/kitchen-rooms/components/studio/luma-voice/luma-captions-drawer";

const image = (id: string): GeneratedChatImage => ({
  id,
  imageDataUrl: `data:image/png;base64,${id}`,
  title: id,
  itemType: "wall",
  prompt: id,
});

describe("selectGeneratedDesigns", () => {
  it("keeps only images from the active generation set", () => {
    const oldImage = image("previous");
    const currentImage = image("current");
    const turns: CaptionTurn[] = [
      { sender: "assistant", text: oldImage.title, generatedImage: oldImage },
      { sender: "assistant", text: currentImage.title, generatedImage: currentImage },
    ];

    expect(selectGeneratedDesigns(turns, [currentImage.id])).toEqual([currentImage]);
  });

  it("keeps requested option order when images finish at different times", () => {
    const optionOne = image("option-one");
    const optionTwo = image("option-two");
    const turns: CaptionTurn[] = [
      { sender: "assistant", text: optionTwo.title, generatedImage: optionTwo },
      { sender: "assistant", text: optionOne.title, generatedImage: optionOne },
    ];

    expect(
      selectGeneratedDesigns(turns, [optionOne.id, optionTwo.id]),
    ).toEqual([optionOne, optionTwo]);
  });
});
