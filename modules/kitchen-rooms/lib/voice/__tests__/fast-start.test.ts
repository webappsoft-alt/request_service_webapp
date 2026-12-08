/**
 * "Voice takes 5s to connect and misses my first words."
 * Words captured while connecting are answered the moment the data channel
 * opens (no intro on top of them), and the WebRTC mic stays muted meanwhile
 * so the same sentence is never heard twice.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { OpenAIRealtimeWebRTCClient, DEFAULT_LUMA_GREETING } from "@/modules/kitchen-rooms/lib/voice/realtime-webrtc-client";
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
  }
}

const micTrack = { enabled: true, stop() {} };

beforeEach(() => {
  peers.length = 0;
  micTrack.enabled = true;
  VoiceCoordinator._reset();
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
  vi.unstubAllGlobals();
});

const session = { value: "ek_test" };
const types = (dc: FakeDataChannel) => dc.sent.map((m) => m.type);

describe("fast voice start", () => {
  it("a pre-warmed key connects without calling the session endpoint", async () => {
    const a = new OpenAIRealtimeWebRTCClient();
    await a.connect({}, session);
    const urls = (fetch as any).mock.calls.map((c: any[]) => String(c[0]));
    expect(urls.some((u: string) => u.includes("/kitchen-rooms/ai/realtime-session"))).toBe(false);
    expect(urls.some((u: string) => u.includes("api.openai.com"))).toBe(true);
  });

  it("onReady fires when the data channel opens", async () => {
    const onReady = vi.fn();
    const a = new OpenAIRealtimeWebRTCClient({ onReady });
    await a.connect({}, session);
    expect(onReady).not.toHaveBeenCalled();
    peers[0].dc.open();
    expect(onReady).toHaveBeenCalledTimes(1);
  });

  it("the mic stays muted while held and is live again when released", async () => {
    const a = new OpenAIRealtimeWebRTCClient();
    a.holdMic(true);
    await a.connect({}, session);
    expect(micTrack.enabled).toBe(false);
    a.holdMic(false);
    expect(micTrack.enabled).toBe(true);
  });

  it("words spoken while connecting are answered directly, with no intro on top", async () => {
    const heard: string[] = [];
    const a = new OpenAIRealtimeWebRTCClient({ onUserInputTranscript: (t) => heard.push(t) });
    await a.connect({}, session);
    const dc = peers[0].dc;
    dc.open();

    expect(a.sendEarlyUtterance("add a sink on the north wall")).toBe(true);
    expect(types(dc)).toEqual(["conversation.item.create", "response.create"]);
    expect(dc.sent[0].item.content[0].text).toBe("add a sink on the north wall");
    expect(heard).toEqual(["add a sink on the north wall"]); // goes through the normal voice pipeline once

    expect(a.triggerInitialGreeting()).toBe(false); // no intro after the user already spoke
    expect(types(dc).filter((t) => t === "response.create").length).toBe(1);
  });

  it("with no early words the short intro plays once", async () => {
    const a = new OpenAIRealtimeWebRTCClient();
    await a.connect({}, session);
    const dc = peers[0].dc;
    dc.open();
    expect(a.triggerInitialGreeting()).toBe(true);
    expect(a.triggerInitialGreeting()).toBe(false);
    expect(dc.sent[0].response.instructions).toContain(DEFAULT_LUMA_GREETING);
    expect(DEFAULT_LUMA_GREETING.split(" ").length).toBeLessThanOrEqual(10);
  });
});
