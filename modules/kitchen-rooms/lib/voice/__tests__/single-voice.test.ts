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

  it("parallel tool calls produce ONE spoken follow-up, after all of them finish", async () => {
    const resolvers: Array<() => void> = [];
    const a = new OpenAIRealtimeWebRTCClient({
      onToolCall: () => new Promise((r) => resolvers.push(() => r({ success: true }))),
    });
    await a.connect({}, session);
    const dc = peers[0].dc;

    await dc.emit({ type: "response.created" });
    const t1 = dc.emit({ type: "response.function_call_arguments.done", call_id: "c1", name: "add_catalog_object", arguments: "{}" });
    const t2 = dc.emit({ type: "response.function_call_arguments.done", call_id: "c2", name: "delete_object", arguments: "{}" });
    await dc.emit({ type: "response.done" });
    expect(responseCreates(dc).length).toBe(0);

    resolvers[0]();
    await t1;
    expect(responseCreates(dc).length).toBe(0); // c2 still running

    resolvers[1]();
    await t2;
    expect(responseCreates(dc).length).toBe(1);
    expect(dc.sent.filter((m) => m.item?.type === "function_call_output").length).toBe(2);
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
