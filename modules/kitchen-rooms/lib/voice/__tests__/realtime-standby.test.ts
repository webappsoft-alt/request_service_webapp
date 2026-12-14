/**
 * "AI takes too long to connect when I open voice."
 * The page opens the OpenAI connection in the background; opening voice then
 * adopts it (no key request, no SDP handshake) and only attaches the mic.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { OpenAIRealtimeWebRTCClient } from "@/modules/kitchen-rooms/lib/voice/realtime-webrtc-client";
import { RealtimeStandby } from "@/modules/kitchen-rooms/lib/voice/realtime-standby";
import { VoiceCoordinator } from "@/modules/kitchen-rooms/lib/voice/voice-coordinator";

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
}

const peers: FakePeer[] = [];
class FakePeer {
  closed = false;
  connectionState = "new";
  onconnectionstatechange: any = null;
  ontrack: any = null;
  dc = new FakeDataChannel();
  attached: any[] = [];
  constructor() {
    peers.push(this);
  }
  addTransceiver() {
    return { sender: { replaceTrack: async (t: any) => void this.attached.push(t) } };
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
    queueMicrotask(() => this.dc.open());
  }
  close() {
    this.closed = true;
    this.connectionState = "closed";
  }
}

const micTrack = { enabled: true, stop() {} };
const key = { value: "ek_standby", dbSessionId: "db1", systemInstructions: "BASE" };

beforeEach(() => {
  peers.length = 0;
  micTrack.enabled = true;
  VoiceCoordinator._reset();
  RealtimeStandby._reset();
  vi.stubGlobal("RTCPeerConnection", FakePeer as any);
  vi.stubGlobal("navigator", {
    mediaDevices: {
      getUserMedia: async () => ({ getTracks: () => [micTrack], getAudioTracks: () => [micTrack] }),
    },
  });
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({ ok: true, status: 200, text: async () => "answer", json: async () => ({}) })),
  );
});

afterEach(() => {
  RealtimeStandby._reset();
  vi.unstubAllGlobals();
});

const fetchUrls = () => (fetch as any).mock.calls.map((c: any[]) => String(c[0]));

describe("background voice connection", () => {
  it("is built ahead of time and adopted instantly when voice opens", async () => {
    expect(await RealtimeStandby.prepare(key, "p1")).toBe(true);
    expect(RealtimeStandby.isReady("p1")).toBe(true);
    const callsBefore = fetchUrls().length;

    const onReady = vi.fn();
    const sessions: any[] = [];
    const client = new OpenAIRealtimeWebRTCClient({ onReady, onSessionReady: (s) => sessions.push(s) });
    client.updateCanvasMemory({ placedItems: ["Sink"], roomType: "kitchen" }, undefined, true);
    await client.connect({ projectId: "p1" }, null);

    expect(fetchUrls().length).toBe(callsBefore); // no key request, no SDP handshake
    expect(peers.length).toBe(1); // the background peer connection is reused
    expect(onReady).toHaveBeenCalledTimes(1);
    expect(sessions).toEqual([{ dbSessionId: "db1" }]);
    expect(peers[0].attached).toEqual([micTrack]); // mic attached without renegotiation
    expect(RealtimeStandby.isReady("p1")).toBe(false); // handed over, not shared

    // The current room is applied before the first user turn; connection alone stays silent.
    expect(peers[0].dc.sent[0].type).toBe("session.update");
    expect(peers[0].dc.sent[0].session.instructions).toContain("BASE");
    expect(peers[0].dc.sent.some((event) => event.type === "response.create")).toBe(false);
  });

  it("is not used for a different project", async () => {
    await RealtimeStandby.prepare(key, "p1");
    const client = new OpenAIRealtimeWebRTCClient();
    await client.connect({ projectId: "p2" }, { value: "ek_fresh" });
    expect(peers.length).toBe(2);
    expect(fetchUrls().filter((u: string) => u.includes("/v1/realtime/calls")).length).toBe(2);
  });

  it("is never built while a live voice session exists, and is rebuilt after it ends", async () => {
    const live = new OpenAIRealtimeWebRTCClient();
    await live.connect({ projectId: "p1" }, { value: "ek_live" });
    expect(RealtimeStandby.canPrepare("p1")).toBe(false);
    expect(await RealtimeStandby.prepare(key, "p1")).toBe(false);

    const poked = vi.fn();
    RealtimeStandby.subscribe(poked);
    live.disconnect();
    expect(poked).toHaveBeenCalled();
    expect(RealtimeStandby.canPrepare("p1")).toBe(true);
  });

  it("a dropped background connection is discarded and the page is told to rebuild", async () => {
    await RealtimeStandby.prepare(key, "p1");
    const poked = vi.fn();
    RealtimeStandby.subscribe(poked);
    peers[0].connectionState = "failed";
    peers[0].onconnectionstatechange?.();
    expect(RealtimeStandby.isReady("p1")).toBe(false);
    expect(peers[0].closed).toBe(true);
    expect(poked).toHaveBeenCalled();
  });

  it("a failed handshake backs off instead of burning keys in a loop", async () => {
    (fetch as any).mockImplementationOnce(async () => ({ ok: false, status: 500, text: async () => "" }));
    expect(await RealtimeStandby.prepare(key, "p1")).toBe(false);
    expect(RealtimeStandby.canPrepare("p1")).toBe(false);
  });
});
