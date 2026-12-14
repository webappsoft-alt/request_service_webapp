/**
 * Regression tests for "I hear multiple agent voices at the same time".
 * Drives the real OpenAIRealtimeWebRTCClient against a fake WebRTC/fetch layer.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { OpenAIRealtimeWebRTCClient } from "@/modules/kitchen-rooms/lib/voice/realtime-webrtc-client";
import { VoiceCoordinator } from "@/modules/kitchen-rooms/lib/voice/voice-coordinator";

class FakeDataChannel {
  readyState = "open";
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
  async emit(msg: any) {
    await this.onmessage?.({ data: JSON.stringify(msg) });
  }
}

const peers: FakePeer[] = [];
class FakePeer {
  closed = false;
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
  async setRemoteDescription() {
    this.connectionState = "connected";
  }
  getReceivers() {
    return [];
  }
  close() {
    this.closed = true;
    this.connectionState = "closed";
  }
}

const tick = () => new Promise((r) => setTimeout(r, 0));
const livePeers = () => peers.filter((p) => !p.closed && p.connectionState === "connected");
const responseCreates = (dc: FakeDataChannel) => dc.sent.filter((m) => m.type === "response.create");

beforeEach(() => {
  peers.length = 0;
  VoiceCoordinator._reset();
  vi.stubGlobal("RTCPeerConnection", FakePeer as any);
  vi.stubGlobal("navigator", {
    mediaDevices: {
      getUserMedia: async () => ({ getTracks: () => [{ stop() {} }], getAudioTracks: () => [] }),
    },
  });
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({ ok: true, status: 200, text: async () => "answer", json: async () => ({}) })),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const session = { value: "ek_test" };

describe("single Luma voice", () => {
  it("delegates finalized voice turns without starting a competing Realtime reply", async () => {
    const heardTurns: string[] = [];
    const a = new OpenAIRealtimeWebRTCClient({
      onUserInputTranscript: (text) => {
        heardTurns.push(text);
        return true;
      },
    });
    await a.connect({}, session);
    const dc = peers[0].dc;

    expect(a.sendTextMessage("Show me wall designs")).toBe(true);
    await dc.emit({
      type: "conversation.item.input_audio_transcription.completed",
      item_id: "mic-turn-1",
      transcript: "Show me cabinet designs",
    });

    expect(heardTurns).toEqual([
      "Show me wall designs",
      "Show me cabinet designs",
    ]);
    expect(responseCreates(dc)).toHaveLength(0);
  });

  it("speaks an externally prepared reply with Realtime tools disabled", async () => {
    const a = new OpenAIRealtimeWebRTCClient();
    await a.connect({}, session);
    const dc = peers[0].dc;

    expect(a.speakAssistantReply("I opened the wall designs.")).toBe(true);

    const systemItem = dc.sent.find(
      (event) =>
        event.type === "conversation.item.create" &&
        event.item?.role === "system",
    );
    expect(systemItem.item.content[0].text).toContain(
      "I opened the wall designs.",
    );
    expect(responseCreates(dc)).toHaveLength(1);
    expect(responseCreates(dc)[0].response).toMatchObject({
      max_output_tokens: 200,
      tool_choice: "none",
    });
  });

  it("a second client takes over: the first session is closed (StrictMode / reconnect)", async () => {
    const a = new OpenAIRealtimeWebRTCClient();
    const b = new OpenAIRealtimeWebRTCClient();
    await a.connect({}, session);
    expect(livePeers().length).toBe(1);
    await b.connect({}, session);
    expect(livePeers().length).toBe(1);
    expect(peers[0].closed).toBe(true);
    expect(VoiceCoordinator.isActiveRealtime(b)).toBe(true);
  });

  it("two overlapping connects end with exactly one live session", async () => {
    const a = new OpenAIRealtimeWebRTCClient();
    const b = new OpenAIRealtimeWebRTCClient();
    await Promise.all([a.connect({}, session), b.connect({}, session)]);
    await tick();
    expect(livePeers().length).toBe(1);
  });

  it("calling connect() twice on the same client never leaves two peer connections", async () => {
    const a = new OpenAIRealtimeWebRTCClient();
    await Promise.all([a.connect({}, session), a.connect({}, session)]);
    await tick();
    expect(livePeers().length).toBe(1);
  });

  it("disconnect() during connect aborts the attempt silently", async () => {
    const statuses: string[] = [];
    const a = new OpenAIRealtimeWebRTCClient({ onStatusChange: (s) => statuses.push(s) });
    const p = a.connect({}, session);
    a.disconnect();
    await p;
    await tick();
    expect(livePeers().length).toBe(0);
    expect(statuses.filter((s) => s === "connected").length).toBe(0);
  });

  it("speaks a confirmation as soon as each placement tool finishes", async () => {
    const resolvers: Array<() => void> = [];
    const a = new OpenAIRealtimeWebRTCClient({
      onToolCall: () => new Promise((r) => resolvers.push(() => r({ success: true }))),
    });
    await a.connect({}, session);
    const dc = peers[0].dc;

    await dc.emit({ type: "response.created" });
    const t1 = dc.emit({ type: "response.function_call_arguments.done", call_id: "c1", name: "add_catalog_object", arguments: "{}" });
    const t2 = dc.emit({ type: "response.function_call_arguments.done", call_id: "c2", name: "add_wall_opening", arguments: "{}" });
    await dc.emit({ type: "response.done" });
    expect(responseCreates(dc).length).toBe(0);

    resolvers[0]();
    await t1;
    expect(responseCreates(dc).length).toBe(1);
    expect(responseCreates(dc)[0].response.instructions).toMatch(/ONLY this item/);

    resolvers[1]();
    await t2;
    expect(responseCreates(dc).length).toBe(1);

    await dc.emit({ type: "response.done" });
    expect(responseCreates(dc).length).toBe(2);
    expect(responseCreates(dc)[1].response).toMatchObject({
      max_output_tokens: 80,
      tool_choice: "none",
    });
    expect(dc.sent.filter((m) => m.item?.type === "function_call_output").length).toBe(2);
  });

  it("catalog browsing stays silent and mutes any speech attached to the tool-call response", async () => {
    const audio = {
      autoplay: false,
      muted: false,
      volume: 1,
      style: {},
      dataset: {},
      srcObject: null,
      src: "",
      currentTime: 0,
      play: async () => {},
      pause: () => {},
      parentNode: { removeChild: () => {} },
    };
    vi.stubGlobal("document", {
      createElement: () => audio,
      body: { appendChild: () => {} },
    });
    const a = new OpenAIRealtimeWebRTCClient({
      onToolCall: async () => ({ success: true, message: "Opened the cabinet shelf." }),
    });
    await a.connect({}, session);
    const dc = peers[0].dc;
    await dc.emit({ type: "response.created" });
    await dc.emit({
      type: "response.output_item.added",
      item: { type: "function_call", call_id: "shelf-1", name: "show_catalog_shelf" },
    });
    expect(audio.muted).toBe(true);
    await dc.emit({ type: "response.output_audio.delta", delta: "preamble" });
    expect(audio.muted).toBe(true);
    await dc.emit({ type: "response.done" });
    await dc.emit({ type: "output_audio_buffer.stopped" });
    await dc.emit({
      type: "response.function_call_arguments.done",
      call_id: "shelf-1",
      name: "show_catalog_shelf",
      arguments: '{"category":"wall_cabinets"}',
    });
    expect(dc.sent.filter((m) => m.item?.type === "function_call_output")).toHaveLength(1);
    expect(responseCreates(dc)).toHaveLength(0);
    expect(audio.muted).toBe(false);
  });

  it("never sends response.create while a response is still active", async () => {
    const a = new OpenAIRealtimeWebRTCClient({ onToolCall: async () => ({ success: true }) });
    await a.connect({}, session);
    const dc = peers[0].dc;
    await dc.emit({ type: "response.created" });
    await dc.emit({ type: "response.function_call_arguments.done", call_id: "c1", name: "move_object", arguments: "{}" });
    expect(responseCreates(dc).length).toBe(0);
    await dc.emit({ type: "response.done" });
    expect(responseCreates(dc).length).toBe(1);
    // a second response.done must not trigger another one
    await dc.emit({ type: "response.done" });
    expect(responseCreates(dc).length).toBe(1);
  });

  it("replaces a queued tool confirmation with the newest user request", async () => {
    const a = new OpenAIRealtimeWebRTCClient({
      onToolCall: async () => ({ success: true, message: "Opened the cabinet shelf." }),
    });
    await a.connect({}, session);
    const dc = peers[0].dc;

    expect(a.sendTextMessage("Show cabinet designs")).toBe(true);
    await dc.emit({ type: "response.created", response: { id: "resp-cabinet" } });
    await dc.emit({
      type: "response.function_call_arguments.done",
      response_id: "resp-cabinet",
      call_id: "cabinet-call",
      name: "move_object",
      arguments: '{"objectId":"cabinet-1","x":1}',
    });
    await tick();

    expect(a.sendTextMessage("Show microwave designs")).toBe(true);
    await dc.emit({ type: "response.done", response: { id: "resp-cabinet" } });

    expect(responseCreates(dc)).toHaveLength(2);
    expect(responseCreates(dc)[1].response.instructions).toBeUndefined();
  });

  it("does not allow system context updates to call tools", async () => {
    const a = new OpenAIRealtimeWebRTCClient({
      onToolCall: async () => ({ success: true }),
    });
    await a.connect({}, session);
    const dc = peers[0].dc;

    expect(a.sendContextNote("The requested design image is now visible.")).toBe(true);

    expect(responseCreates(dc)).toHaveLength(1);
    expect(responseCreates(dc)[0].response).toMatchObject({
      tool_choice: "none",
      instructions: expect.stringMatching(/Do not call tools or initiate any action/),
    });
  });

  it("does not execute a late tool call from a response belonging to an older turn", async () => {
    const toolCalls: string[] = [];
    const a = new OpenAIRealtimeWebRTCClient({
      onToolCall: async (toolCall) => {
        toolCalls.push(toolCall.name);
        return { success: true };
      },
    });
    await a.connect({}, session);
    const dc = peers[0].dc;

    expect(a.sendTextMessage("Show wall designs")).toBe(true);
    await dc.emit({ type: "response.created", response: { id: "resp-wall" } });
    expect(a.sendTextMessage("Show floor designs")).toBe(true);
    await dc.emit({
      type: "response.output_item.added",
      response_id: "resp-wall",
      item: { type: "function_call", call_id: "late-wall-call", name: "show_catalog_shelf" },
    });
    await dc.emit({
      type: "response.function_call_arguments.done",
      response_id: "resp-wall",
      call_id: "late-wall-call",
      name: "show_catalog_shelf",
      arguments: '{"category":"wall_designs"}',
    });

    expect(toolCalls).toEqual([]);
    const skippedOutput = dc.sent.find(
      (event) => event.item?.type === "function_call_output" && event.item.call_id === "late-wall-call",
    );
    expect(JSON.parse(skippedOutput.item.output)).toMatchObject({ skipped: true });
  });

  it("keeps queued replies behind the active response's final WebRTC audio", async () => {
    const a = new OpenAIRealtimeWebRTCClient();
    await a.connect({}, session);
    const dc = peers[0].dc;

    (a as any).requestResponse();
    await dc.emit({ type: "response.created", response: { id: "resp-1" } });
    await dc.emit({ type: "response.output_audio.delta", response_id: "resp-1", delta: "first" });
    await dc.emit({ type: "response.output_audio.delta", response_id: "resp-1", delta: "last" });
    (a as any).requestResponse();
    await dc.emit({
      type: "response.done",
      response: {
        id: "resp-1",
        output: [{ type: "message", content: [{ type: "output_audio" }] }],
      },
    });

    expect(responseCreates(dc)).toHaveLength(1);
    expect(dc.sent.filter((event) => event.type === "output_audio_buffer.clear")).toHaveLength(0);

    await dc.emit({ type: "output_audio_buffer.stopped", response_id: "resp-1" });
    expect(responseCreates(dc)).toHaveLength(2);
  });

  it("does not let late lifecycle events from an old response unlock a newer one", async () => {
    const a = new OpenAIRealtimeWebRTCClient();
    await a.connect({}, session);
    const dc = peers[0].dc;

    (a as any).requestResponse();
    await dc.emit({ type: "response.created", response: { id: "resp-1" } });
    await dc.emit({ type: "response.output_audio.delta", response_id: "resp-1", delta: "audio" });
    (a as any).requestResponse();
    await dc.emit({ type: "response.done", response: { id: "resp-1" } });
    await dc.emit({ type: "output_audio_buffer.stopped", response_id: "resp-1" });
    expect(responseCreates(dc)).toHaveLength(2);

    await dc.emit({ type: "response.created", response: { id: "resp-2" } });
    (a as any).requestResponse();
    await dc.emit({ type: "response.done", response: { id: "resp-1" } });
    await dc.emit({ type: "output_audio_buffer.stopped", response_id: "resp-1" });
    expect(responseCreates(dc)).toHaveLength(2);

    await dc.emit({ type: "response.done", response: { id: "resp-2", output: [] } });
    expect(responseCreates(dc)).toHaveLength(3);
  });

  it("publishes the final transcript only after its audio playback completes", async () => {
    const completed: string[] = [];
    const a = new OpenAIRealtimeWebRTCClient({
      onTranscriptComplete: (transcript) => completed.push(transcript),
    });
    await a.connect({}, session);
    const dc = peers[0].dc;
    const transcript = "I am using the latest 3D modelling technology.";

    (a as any).requestResponse();
    await dc.emit({ type: "response.created", response: { id: "resp-audio" } });
    await dc.emit({
      type: "response.output_audio_transcript.done",
      response_id: "resp-audio",
      transcript,
    });
    await dc.emit({
      type: "response.done",
      response: {
        id: "resp-audio",
        output: [{ type: "message", content: [{ type: "output_audio" }] }],
      },
    });

    expect(completed).toEqual([]);
    await dc.emit({ type: "output_audio_buffer.stopped", response_id: "resp-audio" });
    expect(completed).toEqual([transcript]);
  });

  it("preserves a short spoken answer exactly through playback completion", async () => {
    const completed: string[] = [];
    const a = new OpenAIRealtimeWebRTCClient({
      onTranscriptComplete: (transcript) => completed.push(transcript),
    });
    await a.connect({}, session);
    const dc = peers[0].dc;

    (a as any).requestResponse();
    await dc.emit({ type: "response.created", response: { id: "resp-short" } });
    await dc.emit({
      type: "response.output_audio_transcript.done",
      response_id: "resp-short",
      transcript: "Okay.",
    });
    await dc.emit({
      type: "response.done",
      response: {
        id: "resp-short",
        output: [{ type: "message", content: [{ type: "output_audio" }] }],
      },
    });
    await dc.emit({ type: "output_audio_buffer.stopped", response_id: "resp-short" });

    expect(completed).toEqual(["Okay."]);
  });

  it("lets a newer user command supersede an older tool that is still running", async () => {
    const oldTool: { finish?: (result: Record<string, any>) => void } = {};
    const a = new OpenAIRealtimeWebRTCClient({
      onToolCall: () =>
        new Promise((resolve) => {
          oldTool.finish = resolve;
        }),
    });
    await a.connect({}, session);
    const dc = peers[0].dc;

    expect(a.sendTextMessage("Show cabinet designs")).toBe(true);
    await dc.emit({ type: "response.created", response: { id: "resp-cabinet" } });
    await dc.emit({
      type: "response.output_item.added",
      response_id: "resp-cabinet",
      item: { type: "function_call", call_id: "cabinet-call", name: "show_catalog_shelf" },
    });
    void dc.emit({
      type: "response.function_call_arguments.done",
      response_id: "resp-cabinet",
      call_id: "cabinet-call",
      name: "show_catalog_shelf",
      arguments: '{"category":"wall_cabinets"}',
    });
    await tick();
    await dc.emit({
      type: "response.done",
      response: { id: "resp-cabinet", output: [{ type: "function_call" }] },
    });

    expect(a.sendTextMessage("Show microwave designs")).toBe(true);
    expect(responseCreates(dc)).toHaveLength(2);
    const supersededOutput = dc.sent.find(
      (event) => event.item?.type === "function_call_output" && event.item.call_id === "cabinet-call",
    );
    expect(JSON.parse(supersededOutput.item.output)).toMatchObject({
      success: false,
      skipped: true,
    });

    oldTool.finish?.({ success: true, message: "Opened the cabinet shelf." });
    await tick();
    const outputs = dc.sent.filter(
      (event) => event.item?.type === "function_call_output" && event.item.call_id === "cabinet-call",
    );
    expect(outputs).toHaveLength(1);
    expect(responseCreates(dc)).toHaveLength(2);
  });

  it("processes a new voice turn while image generation continues in the background", async () => {
    const generation: { finish?: (result: Record<string, unknown>) => void } = {};
    const heardTurns: string[] = [];
    const a = new OpenAIRealtimeWebRTCClient({
      onToolCall: () =>
        new Promise((resolve) => {
          generation.finish = resolve;
        }),
      onUserInputTranscript: (text) => { heardTurns.push(text); },
    });
    await a.connect({}, session);
    const dc = peers[0].dc;

    expect(a.sendTextMessage("Generate a refrigerator design")).toBe(true);
    await dc.emit({ type: "response.created", response: { id: "resp-generation" } });
    await dc.emit({
      type: "response.output_item.added",
      response_id: "resp-generation",
      item: { type: "function_call", call_id: "generation-call", name: "generate_design_image" },
    });
    void dc.emit({
      type: "response.function_call_arguments.done",
      response_id: "resp-generation",
      call_id: "generation-call",
      name: "generate_design_image",
      arguments: '{"prompt":"refrigerator design"}',
    });
    await tick();
    a.preserveToolCallInBackground("generation-call");
    const pendingOutput = dc.sent.find(
      (event) => event.item?.type === "function_call_output" && event.item.call_id === "generation-call",
    );
    expect(JSON.parse(pendingOutput.item.output)).toMatchObject({
      success: true,
      pending: true,
    });
    await dc.emit({
      type: "response.done",
      response: { id: "resp-generation", output: [{ type: "function_call" }] },
    });

    await dc.emit({
      type: "conversation.item.input_audio_transcription.completed",
      item_id: "mic-turn-2",
      transcript: "Show microwave designs",
    });
    expect(heardTurns).toEqual([
      "Generate a refrigerator design",
      "Show microwave designs",
    ]);
    expect(responseCreates(dc)).toHaveLength(2);

    generation.finish?.({ success: true, message: "Generated the refrigerator design." });
    await tick();
    const outputs = dc.sent.filter(
      (event) => event.item?.type === "function_call_output" && event.item.call_id === "generation-call",
    );
    expect(outputs).toHaveLength(1);
    expect(responseCreates(dc)).toHaveLength(2);
  });

  it("a stale session's late events are ignored", async () => {
    const calls: string[] = [];
    const a = new OpenAIRealtimeWebRTCClient({ onToolCall: async (t) => (calls.push(t.callId), { success: true }) });
    const b = new OpenAIRealtimeWebRTCClient();
    await a.connect({}, session);
    const staleDc = peers[0].dc;
    await b.connect({}, session);
    await staleDc.emit({ type: "response.function_call_arguments.done", call_id: "late", name: "add_catalog_object", arguments: "{}" });
    expect(calls).toEqual([]);
  });
});
