/**
 * "Luma is badly interrupted by background noise / another voice."
 * Speech heard while she talks only ducks her; she is cut off only for words
 * addressed to her. Noise, filler, TV chatter and her own echo never stop her.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { shouldInterruptFor, hasRealWords, isEchoOfAssistant, DUCK_VOLUME } from "@/modules/kitchen-rooms/lib/voice/barge-in";
import { OpenAIRealtimeWebRTCClient } from "@/modules/kitchen-rooms/lib/voice/realtime-webrtc-client";
import { VoiceCoordinator } from "@/modules/kitchen-rooms/lib/voice/voice-coordinator";
import { RealtimeStandby } from "@/modules/kitchen-rooms/lib/voice/realtime-standby";

describe("barge-in policy", () => {
  it.each([
    "Stop.",
    "Wait, make the island bigger instead.",
    "No, the other wall.",
    "Yes.",
    "Can you add a sink?",
    "Move the fridge to the corner",
    "Luma, hold on",
    "What does that cost?",
  ])("interrupts for %j", (t) => expect(shouldInterruptFor(t)).toBe(true));

  it.each([
    "",
    "Uh",
    "Hmm.",
    "Thank you for watching!", // whisper-style hallucination
    "Today the weather across the region stays cloudy, with light rain expected later this evening.",
    "and into tomorrow morning.",
    "The game went into overtime last night.",
  ])("does not interrupt for %j", (t) => expect(shouldInterruptFor(t)).toBe(false));

  it("ignores Luma's own voice leaking back through the speakers", () => {
    const said = "Sure, I added a white shaker cabinet on the north wall next to the sink.";
    expect(isEchoOfAssistant("I added a white shaker cabinet on the north wall", said)).toBe(true);
    expect(shouldInterruptFor("I added a white shaker cabinet on the north wall", said)).toBe(false);
    expect(shouldInterruptFor("no, make it the south wall", said)).toBe(true);
  });

  it("real words vs filler", () => {
    expect(hasRealWords("yes")).toBe(true);
    expect(hasRealWords("ok")).toBe(false); // lone "ok" is a known transcription hallucination
    expect(hasRealWords("um")).toBe(false);
  });
});

// ---------- client turn handling (simulated server events) ----------
class FakeDataChannel {
  readyState = "connecting";
  sent: any[] = [];
  onopen: any = null;
  onclose: any = null;
  onmessage: any = null;
  send(raw: string) {
    this.sent.push(JSON.parse(raw));
  }
  close() {
    this.readyState = "closed";
  }
  open() {
    this.readyState = "open";
    this.onopen?.();
  }
  server(ev: any) {
    this.onmessage?.({ data: JSON.stringify(ev) });
  }
}
const peers: any[] = [];
class FakePeer {
  connectionState = "new";
  onconnectionstatechange: any = null;
  ontrack: any = null;
  dc = new FakeDataChannel();
  constructor() {
    peers.push(this);
  }
  addTransceiver() {
    return { sender: { replaceTrack: async () => {} } };
  }
  createDataChannel() {
    return this.dc;
  }
  async createOffer() {
    return { sdp: "offer", type: "offer" };
  }
  async setLocalDescription() {}
  async setRemoteDescription() {}
  getReceivers() {
    return [];
  }
  close() {}
}
class FakeAudio {
  volume = 1;
  muted = false;
  autoplay = false;
  style: any = {};
  dataset: any = {};
  srcObject: any = null;
  src = "";
  currentTime = 0;
  parentNode: any = null;
  play() {
    return Promise.resolve();
  }
  pause() {}
}

beforeEach(() => {
  peers.length = 0;
  vi.useFakeTimers();
  VoiceCoordinator._reset();
  RealtimeStandby._reset();
  const audio = new FakeAudio();
  vi.stubGlobal("document", {
    createElement: () => audio,
    body: { appendChild: (el: any) => (el.parentNode = { removeChild() {} }) },
  });
  vi.stubGlobal("RTCPeerConnection", FakePeer as any);
  vi.stubGlobal("navigator", {
    mediaDevices: { getUserMedia: async () => ({ getTracks: () => [], getAudioTracks: () => [] }) },
  });
  vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, status: 200, text: async () => "answer" })));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function speakingLuma() {
  const heard: string[] = [];
  const client = new OpenAIRealtimeWebRTCClient({ onUserInputTranscript: (t) => heard.push(t) });
  await client.connect({}, { value: "ek" });
  const dc: FakeDataChannel = peers[0].dc;
  dc.open();
  const audio = (client as any).audioEl as FakeAudio;
  dc.server({ type: "response.created" });
  dc.server({ type: "output_audio_buffer.started" });
  dc.server({ type: "response.output_audio_transcript.delta", delta: "Sure, I added a white shaker cabinet on the north wall." });
  dc.sent.length = 0;
  return { client, dc, audio, heard };
}
const sentTypes = (dc: FakeDataChannel) => dc.sent.map((m) => m.type);

describe("Luma while background voices / noise are heard", () => {
  it("a TV voice only ducks her; she continues at full volume and the words are dropped", async () => {
    const { dc, audio, heard } = await speakingLuma();
    dc.server({ type: "input_audio_buffer.speech_started", item_id: "tv1", audio_start_ms: 1000 });
    expect(audio.volume).toBe(DUCK_VOLUME);
    expect(sentTypes(dc)).not.toContain("response.cancel");
    dc.server({ type: "input_audio_buffer.speech_stopped", item_id: "tv1", audio_end_ms: 5000 });
    dc.server({
      type: "conversation.item.input_audio_transcription.completed",
      item_id: "tv1",
      transcript: "Today the weather stays cloudy, with light rain expected later this evening.",
    });
    expect(audio.volume).toBe(1);
    expect(sentTypes(dc)).toEqual(["conversation.item.delete"]);
    expect(heard).toEqual([]);
  });

  it("a noise blip that transcribes to nothing never interrupts", async () => {
    const { dc, audio } = await speakingLuma();
    dc.server({ type: "input_audio_buffer.speech_started", item_id: "n1", audio_start_ms: 0 });
    dc.server({ type: "input_audio_buffer.speech_stopped", item_id: "n1", audio_end_ms: 700 });
    dc.server({ type: "conversation.item.input_audio_transcription.completed", item_id: "n1", transcript: "" });
    expect(audio.volume).toBe(1);
    expect(sentTypes(dc)).not.toContain("response.cancel");
  });

  it("if the words never arrive she is not cut off on a guess", async () => {
    const { dc, audio } = await speakingLuma();
    dc.server({ type: "input_audio_buffer.speech_started", item_id: "x", audio_start_ms: 0 });
    dc.server({ type: "input_audio_buffer.speech_stopped", item_id: "x", audio_end_ms: 900 });
    vi.advanceTimersByTime(3000);
    expect(audio.volume).toBe(1);
    expect(sentTypes(dc)).toEqual([]);
  });

  it("the user saying 'stop, make the island bigger' interrupts her and is answered", async () => {
    const { dc, heard } = await speakingLuma();
    dc.server({ type: "input_audio_buffer.speech_started", item_id: "u1", audio_start_ms: 0 });
    dc.server({ type: "input_audio_buffer.speech_stopped", item_id: "u1", audio_end_ms: 2400 });
    dc.server({
      type: "conversation.item.input_audio_transcription.completed",
      item_id: "u1",
      transcript: "Stop, make the island bigger.",
    });
    expect(sentTypes(dc)).toEqual(["response.cancel", "output_audio_buffer.clear"]);
    expect(heard).toEqual(["Stop, make the island bigger."]);
    // The new answer starts as soon as the cancelled one is closed.
    dc.server({ type: "response.done" });
    expect(sentTypes(dc)).toContain("response.create");
  });
});

describe("Luma idle", () => {
  async function idle() {
    const heard: string[] = [];
    const client = new OpenAIRealtimeWebRTCClient({ onUserInputTranscript: (t) => heard.push(t) });
    await client.connect({}, { value: "ek" });
    const dc: FakeDataChannel = peers[0].dc;
    dc.open();
    dc.sent.length = 0;
    return { dc, heard };
  }

  it("a normal-length request is answered the moment the user stops (no transcript wait)", async () => {
    const { dc } = await idle();
    dc.server({ type: "input_audio_buffer.speech_started", item_id: "a", audio_start_ms: 0 });
    dc.server({ type: "input_audio_buffer.speech_stopped", item_id: "a", audio_end_ms: 2700 });
    // Answer first, then server VAD goes off because Luma is about to talk.
    expect(sentTypes(dc)).toEqual(["response.create", "session.update", "input_audio_buffer.clear"]);
  });

  it("a short word is answered once its transcript confirms real words", async () => {
    const { dc, heard } = await idle();
    dc.server({ type: "input_audio_buffer.speech_started", item_id: "b", audio_start_ms: 0 });
    dc.server({ type: "input_audio_buffer.speech_stopped", item_id: "b", audio_end_ms: 1000 });
    expect(sentTypes(dc)).toEqual([]);
    dc.server({ type: "conversation.item.input_audio_transcription.completed", item_id: "b", transcript: "Yes." });
    expect(sentTypes(dc)).toEqual(["response.create"]);
    expect(heard).toEqual(["Yes."]);
  });

  it("a short noise is never answered", async () => {
    const { dc } = await idle();
    dc.server({ type: "input_audio_buffer.speech_started", item_id: "c", audio_start_ms: 0 });
    dc.server({ type: "input_audio_buffer.speech_stopped", item_id: "c", audio_end_ms: 900 });
    dc.server({ type: "conversation.item.input_audio_transcription.completed", item_id: "c", transcript: "Hmm." });
    expect(sentTypes(dc)).toEqual(["conversation.item.delete"]);
  });
});

// ---------- found in the live browser test ----------
import { isPromptEcho, LocalSpeechDetector, TRANSCRIPTION_PROMPT } from "@/modules/kitchen-rooms/lib/voice/barge-in";

describe("live findings", () => {
  it("the transcription prompt echoed back on noise is treated as noise", () => {
    expect(isPromptEcho(TRANSCRIPTION_PROMPT)).toBe(true);
    expect(hasRealWords("Kitchen and bathroom remodeling voice commands: room design, templates, cabinets")).toBe(false);
    expect(shouldInterruptFor(TRANSCRIPTION_PROMPT)).toBe(false);
    expect(isPromptEcho("add a kitchen island")).toBe(false);
  });

  it("local detector: ignores a steady room, fires on speech-like onset, ends after the pause", () => {
    const d = new LocalSpeechDetector();
    for (let i = 0; i < 100; i++) expect(d.feed(-62, 30)).toBeNull(); // room tone
    const evs: any[] = [];
    for (let i = 0; i < 40; i++) evs.push(d.feed(-30, 30)); // 1.2s of speech
    for (let i = 0; i < 25; i++) evs.push(d.feed(-62, 30)); // pause
    const got = evs.filter(Boolean);
    expect(got[0]).toEqual({ type: "start" });
    expect(got[1].type).toBe("end");
    expect(got[1].speechMs).toBeGreaterThanOrEqual(1100);
  });

  it("a 60ms click does not count as speech", () => {
    const d = new LocalSpeechDetector();
    for (let i = 0; i < 50; i++) d.feed(-62, 30);
    expect([d.feed(-20, 30), d.feed(-20, 30)].filter(Boolean)).toEqual([]);
  });

  it("Luma counts as speaking until playback ends, not when generation ends", async () => {
    const { client, dc } = await speakingLuma();
    dc.server({ type: "response.done" }); // generation done, audio still playing
    expect((client as any).isSpeaking).toBe(true);
    dc.server({ type: "input_audio_buffer.speech_started", item_id: "s", audio_start_ms: 0 });
    expect((client as any).turns.get("s").bargeIn).toBe(true);
    dc.server({ type: "output_audio_buffer.stopped" });
    expect((client as any).isSpeaking).toBe(false);
  });

  it("server VAD is switched off while Luma talks and back on when she is silent", async () => {
    const heard: string[] = [];
    const client = new OpenAIRealtimeWebRTCClient({ onUserInputTranscript: (t) => heard.push(t) });
    await client.connect({}, { value: "ek" });
    const dc: FakeDataChannel = peers[0].dc;
    dc.open();
    dc.server({ type: "response.created" });
    const upd = dc.sent.filter((m) => m.type === "session.update");
    expect(upd.at(-1).session.audio.input.turn_detection).toBeNull();
    dc.server({ type: "output_audio_buffer.started" });
    dc.server({ type: "response.done" });
    dc.server({ type: "output_audio_buffer.stopped" });
    vi.advanceTimersByTime(400);
    const last = dc.sent.filter((m) => m.type === "session.update").at(-1);
    expect(last.session.audio.input.turn_detection.type).toBe("server_vad");
  });

  it("manual mode: background voice snippet is checked and dropped, Luma keeps talking", async () => {
    const { client, dc, audio, heard } = await speakingLuma();
    (client as any).localSpeechStarted();
    expect(audio.volume).toBe(DUCK_VOLUME);
    (client as any).localSpeechEnded(2500);
    expect(sentTypes(dc)).toContain("input_audio_buffer.commit");
    dc.server({ type: "input_audio_buffer.committed", item_id: "m1" });
    dc.server({
      type: "conversation.item.input_audio_transcription.completed",
      item_id: "m1",
      transcript: "Today the weather across the region stays cloudy.",
    });
    expect(audio.volume).toBe(1);
    expect(sentTypes(dc)).toContain("conversation.item.delete");
    expect(sentTypes(dc)).not.toContain("output_audio_buffer.clear");
    expect(heard).toEqual([]);
  });

  it("manual mode: 'Stop.' cuts Luma off and is answered", async () => {
    const { client, dc, heard } = await speakingLuma();
    (client as any).localSpeechStarted();
    (client as any).localSpeechEnded(600);
    dc.server({ type: "input_audio_buffer.committed", item_id: "m2" });
    dc.server({ type: "conversation.item.input_audio_transcription.completed", item_id: "m2", transcript: "Stop." });
    expect(sentTypes(dc)).toEqual(expect.arrayContaining(["response.cancel", "output_audio_buffer.clear"]));
    expect(heard).toEqual(["Stop."]);
  });

  it("manual mode: a too-short snippet (commit rejected) just restores Luma", async () => {
    const { client, dc, audio } = await speakingLuma();
    (client as any).localSpeechStarted();
    (client as any).localSpeechEnded(300);
    dc.server({ type: "error", error: { code: "input_audio_buffer_commit_empty", message: "buffer too small" } });
    expect(audio.volume).toBe(1);
  });
});
