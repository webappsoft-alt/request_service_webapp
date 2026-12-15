import { describe, expect, it } from "vitest";
import {
  mergeStoredVoiceMessages,
  type StoredRecordedVoiceMessage,
  type VoiceMessageTurn,
} from "@/modules/kitchen-rooms/lib/voice/recorded-voice-message-store";

const voiceMessage = (
  overrides: Partial<StoredRecordedVoiceMessage> = {},
): StoredRecordedVoiceMessage => ({
  id: "local-voice-1",
  projectId: "project-1",
  blob: new Blob(["audio"]),
  waveform: [0.2, 0.8],
  durationSec: 2,
  transcript: "Change the cabinets to white.",
  createdAt: Date.parse("2026-12-15T10:00:00.000Z"),
  ...overrides,
});

const restore = (
  turns: VoiceMessageTurn[],
  messages: StoredRecordedVoiceMessage[],
) =>
  mergeStoredVoiceMessages(
    turns,
    messages,
    () => "blob:restored",
    (message, audioUrl) => ({
      id: message.id,
      sender: "user",
      text: message.transcript,
      isVoiceMessage: true,
      audioUrl,
      waveform: message.waveform,
      durationSec: message.durationSec,
      createdAt: new Date(message.createdAt).toISOString(),
    }),
  );

describe("mergeStoredVoiceMessages", () => {
  it("reattaches audio to the persisted conversation message by server id", () => {
    const restored = restore(
      [
        {
          id: "server-1",
          sender: "user",
          text: "Change the cabinets to white.",
          isVoiceMessage: true,
          createdAt: "2026-12-15T10:00:02.000Z",
        },
      ],
      [voiceMessage({ serverMessageId: "server-1" })],
    );

    expect(restored).toHaveLength(1);
    expect(restored[0]).toMatchObject({
      id: "server-1",
      audioUrl: "blob:restored",
      waveform: [0.2, 0.8],
      durationSec: 2,
    });
  });

  it("matches the transcript when the server id was not saved before refresh", () => {
    const restored = restore(
      [
        {
          id: "server-1",
          sender: "user",
          text: "Change the cabinets to white.",
          isVoiceMessage: true,
          createdAt: "2026-12-15T10:00:02.000Z",
        },
      ],
      [voiceMessage()],
    );

    expect(restored).toHaveLength(1);
    expect(restored[0].audioUrl).toBe("blob:restored");
  });

  it("restores voice notes locally when no conversation record exists", () => {
    const restored = restore([], [
      voiceMessage({ transcript: "", serverMessageId: undefined }),
    ]);

    expect(restored).toHaveLength(1);
    expect(restored[0]).toMatchObject({
      id: "local-voice-1",
      sender: "user",
      text: "",
      isVoiceMessage: true,
      audioUrl: "blob:restored",
    });
  });
});
