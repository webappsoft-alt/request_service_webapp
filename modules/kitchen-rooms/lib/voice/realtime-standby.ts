/**
 * Background ("standby") OpenAI Realtime connection.
 *
 * Opening voice used to run, in sequence: mic permission -> SDP POST to OpenAI
 * (TLS + session creation, 1-2s) -> ICE/DTLS handshake -> data channel open.
 * That is 2-4s before Luma can hear anything, even with a pre-minted key.
 *
 * The canvas page instead builds the WHOLE connection while the room loads:
 * peer connection, audio transceiver (no mic yet) and an open data channel.
 * When the user opens voice, the client adopts this live transport and only
 * attaches the mic track (replaceTrack, no renegotiation), so Luma is ready
 * in roughly the time it takes to get the mic (~100-300ms).
 *
 * The idle session sends no audio and creates no responses, so it uses no
 * tokens. It is recycled before OpenAI's session time limit, rebuilt if the
 * network drops it, and never built while a live voice session exists.
 */

import { VoiceCoordinator } from "@/modules/kitchen-rooms/lib/voice/voice-coordinator";
import { realtimeCallsUrl, type PrefetchedRealtimeSession } from "@/modules/kitchen-rooms/lib/voice/realtime-webrtc-client";

export interface StandbyTransport {
  pc: RTCPeerConnection;
  dc: RTCDataChannel;
  transceiver: RTCRtpTransceiver;
  remoteStream: MediaStream | null;
  session: PrefetchedRealtimeSession;
  projectId: string;
  createdAt: number;
}

/** Rebuild well before OpenAI's realtime session duration limit. */
export const STANDBY_MAX_AGE_MS = 20 * 60 * 1000;
const HANDSHAKE_TIMEOUT_MS = 10_000;

let ready: StandbyTransport | null = null;
let preparing: { projectId: string; cancelled: boolean; pc: RTCPeerConnection | null } | null = null;
let recycleTimer: ReturnType<typeof setTimeout> | null = null;
let cooldownTimer: ReturnType<typeof setTimeout> | null = null;
let cooldownUntil = 0;
let failures = 0;
const listeners = new Set<() => void>();

function notify(): void {
  listeners.forEach((fn) => {
    try {
      fn();
    } catch {}
  });
}

function closeQuietly(pc: RTCPeerConnection | null, dc?: RTCDataChannel | null): void {
  if (dc) {
    dc.onopen = null;
    dc.onclose = null;
    dc.onmessage = null;
    try {
      dc.close();
    } catch {}
  }
  if (pc) {
    pc.onconnectionstatechange = null;
    pc.ontrack = null;
    try {
      pc.close();
    } catch {}
  }
}

function clearRecycle(): void {
  if (recycleTimer) {
    clearTimeout(recycleTimer);
    recycleTimer = null;
  }
}

function dropReady(): void {
  clearRecycle();
  if (ready) {
    const t = ready;
    ready = null;
    closeQuietly(t.pc, t.dc);
  }
}

function fail(): void {
  failures += 1;
  const wait = Math.min(60_000, 5_000 * 2 ** (failures - 1));
  cooldownUntil = Date.now() + wait;
  if (cooldownTimer) clearTimeout(cooldownTimer);
  cooldownTimer = setTimeout(() => {
    cooldownTimer = null;
    notify();
  }, wait);
}

export const RealtimeStandby = {
  /** True when a standby could be built right now (worth spending a key on). */
  canPrepare(projectId: string | undefined | null): boolean {
    if (!projectId || typeof RTCPeerConnection === "undefined") return false;
    if (VoiceCoordinator.hasRealtime()) return false;
    if (Date.now() < cooldownUntil) return false;
    if (preparing && !preparing.cancelled) return false;
    return !(ready && ready.projectId === projectId);
  },

  isReady(projectId: string | undefined | null): boolean {
    return (
      !!ready &&
      ready.projectId === projectId &&
      ready.dc.readyState === "open" &&
      ready.pc.connectionState !== "failed" &&
      ready.pc.connectionState !== "closed"
    );
  },

  /** Build the background connection with a freshly minted ephemeral key. */
  async prepare(session: PrefetchedRealtimeSession, projectId: string): Promise<boolean> {
    if (!session?.value || !RealtimeStandby.canPrepare(projectId)) return false;
    if (ready && ready.projectId !== projectId) dropReady();
    if (preparing) {
      preparing.cancelled = true;
      closeQuietly(preparing.pc);
    }
    const attempt = { projectId, cancelled: false, pc: null as RTCPeerConnection | null };
    preparing = attempt;
    let pc: RTCPeerConnection | null = null;
    let dc: RTCDataChannel | null = null;
    try {
      pc = new RTCPeerConnection({
        iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
        iceCandidatePoolSize: 4,
      });
      attempt.pc = pc;
      const transceiver = pc.addTransceiver("audio", { direction: "sendrecv" });
      let remoteStream: MediaStream | null = null;
      pc.ontrack = (event) => {
        if (event.streams[0]) remoteStream = event.streams[0];
      };
      dc = pc.createDataChannel("oai-events");
      const channel = dc;
      const opened = new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error("standby data channel timeout")), HANDSHAKE_TIMEOUT_MS);
        channel.onopen = () => {
          clearTimeout(timer);
          resolve();
        };
        channel.onclose = () => {
          clearTimeout(timer);
          reject(new Error("standby data channel closed"));
        };
      });
      opened.catch(() => {});

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      if (attempt.cancelled) throw new Error("cancelled");
      const res = await fetch(realtimeCallsUrl(session.model), {
        method: "POST",
        body: offer.sdp,
        headers: { Authorization: `Bearer ${session.value}`, "Content-Type": "application/sdp" },
        signal: AbortSignal.timeout(HANDSHAKE_TIMEOUT_MS),
      });
      if (!res.ok) throw new Error(`standby SDP handshake failed (${res.status})`);
      const answer = await res.text();
      if (attempt.cancelled) throw new Error("cancelled");
      await pc.setRemoteDescription({ type: "answer", sdp: answer });
      await opened;
      // A live voice session started meanwhile: it wins; this is not a failure.
      if (VoiceCoordinator.hasRealtime()) attempt.cancelled = true;
      if (attempt.cancelled) throw new Error("cancelled");

      // Idle until adopted: ignore server chatter (session.created etc.).
      channel.onmessage = null;
      const transport: StandbyTransport = {
        pc,
        dc: channel,
        transceiver,
        get remoteStream() {
          return remoteStream;
        },
        session,
        projectId,
        createdAt: Date.now(),
      } as StandbyTransport;
      const ownPc = pc;
      const lost = () => {
        if (ready?.pc !== ownPc) return;
        dropReady();
        notify();
      };
      channel.onclose = lost;
      pc.onconnectionstatechange = () => {
        if (ownPc.connectionState === "failed" || ownPc.connectionState === "closed") lost();
      };
      ready = transport;
      preparing = null;
      failures = 0;
      clearRecycle();
      recycleTimer = setTimeout(() => {
        recycleTimer = null;
        if (ready?.pc === ownPc) {
          dropReady();
          notify();
        }
      }, STANDBY_MAX_AGE_MS);
      notify();
      return true;
    } catch {
      closeQuietly(pc, dc);
      if (preparing === attempt) {
        preparing = null;
        if (!attempt.cancelled) fail();
        notify();
      }
      return false;
    }
  },

  /** Hand the live transport to a voice client (it becomes the client's own). */
  take(projectId: string | undefined | null): StandbyTransport | null {
    if (!RealtimeStandby.isReady(projectId)) return null;
    const t = ready!;
    clearRecycle();
    ready = null;
    t.dc.onopen = null;
    t.dc.onclose = null;
    t.dc.onmessage = null;
    t.pc.onconnectionstatechange = null;
    t.pc.ontrack = null;
    notify();
    return t;
  },

  /** Close any standby (project change, page unmount). */
  discard(): void {
    if (preparing) {
      preparing.cancelled = true;
      closeQuietly(preparing.pc);
      preparing = null;
    }
    dropReady();
  },

  /** Re-check whether a standby should be built (called when a live session ends). */
  poke(): void {
    notify();
  },

  subscribe(fn: () => void): () => void {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },

  /** Test helper. */
  _reset(): void {
    RealtimeStandby.discard();
    if (cooldownTimer) clearTimeout(cooldownTimer);
    cooldownTimer = null;
    cooldownUntil = 0;
    failures = 0;
    listeners.clear();
  },
};
