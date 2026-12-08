import { kitchenApiUrl } from "@/modules/kitchen-rooms/lib/kitchen-paths";
/**
 * OpenAI Realtime WebRTC Client for Luma AI
 * Direct full-duplex 24kHz audio + data channel for tools, VAD, and synchronized captions
 */

import {
  DUCK_VOLUME,
  IMMEDIATE_REPLY_MIN_MS,
  LocalSpeechDetector,
  SERVER_TURN_DETECTION,
  TRANSCRIPT_WAIT_MS,
  hasRealWords,
  isEchoOfAssistant,
  shouldInterruptFor,
} from "@/modules/kitchen-rooms/lib/voice/barge-in";
import { VoiceCoordinator } from "@/modules/kitchen-rooms/lib/voice/voice-coordinator";
import { ENGLISH_ONLY_REPLY, isNonEnglish } from "@/modules/kitchen-rooms/lib/ai/english-only";
import { RealtimeStandby, type StandbyTransport } from "@/modules/kitchen-rooms/lib/voice/realtime-standby";

export interface RealtimeToolCall {
  callId: string;
  name: string;
  arguments: Record<string, any>;
}

export interface RealtimeClientCallbacks {
  onStatusChange?: (status: "idle" | "connecting" | "connected" | "error" | "closed") => void;
  onListeningChange?: (isListening: boolean) => void;
  onSpeakingChange?: (isSpeaking: boolean) => void;
  onTranscriptDelta?: (delta: string) => void;
  onTranscriptComplete?: (transcript: string) => void;
  onUserInputTranscript?: (transcript: string) => void;
  onToolCall?: (toolCall: RealtimeToolCall) => Promise<Record<string, any> | void>;
  onSessionReady?: (sessionData: { dbSessionId?: string }) => void;
  /** The data channel is open: the model can now hear, speak and call tools. */
  onReady?: () => void;
  onError?: (error: Error | string) => void;
}

export interface PrefetchedRealtimeSession {
  value: string;
  dbSessionId?: string;
  systemInstructions?: string;
  /** Model the ephemeral key was minted for; the SDP call must name it. */
  model?: string;
}

/** WebRTC SDP endpoint. OpenAI rejects the call (400) when no model is named. */
export function realtimeCallsUrl(model?: string): string {
  return `https://api.openai.com/v1/realtime/calls?model=${encodeURIComponent(model || "gpt-realtime")}`;
}

/** How long a pre-warmed ephemeral key is reused (the server mints it for 30 min). */
export const PREWARM_TTL_MS = 25 * 60 * 1000;

/** Short so the user is never kept waiting for the intro (about 1.5s of speech). */
export const DEFAULT_LUMA_GREETING = "Hi, I'm RS Remodeling AI. What shall we design?";

export class OpenAIRealtimeWebRTCClient {
  /** While true the mic track is attached but muted (speech heard while connecting is being handed over). */
  private micHeld: boolean = false;
  private pc: RTCPeerConnection | null = null;
  private dc: RTCDataChannel | null = null;
  private localStream: MediaStream | null = null;
  private audioEl: HTMLAudioElement | null = null;
  private isSpeaking: boolean = false;
  private isListening: boolean = false;
  private isSpeakerMuted: boolean = false;
  private currentTranscript: string = "";
  private callbacks: RealtimeClientCallbacks;
  private pendingToolCalls: Map<string, { name: string; callId: string }> = new Map();
  private executedToolCalls: Set<string> = new Set();
  private hasGreeted: boolean = false;
  private isInitialGreetingActive: boolean = false;
  private greetingSafetyTimer: ReturnType<typeof setTimeout> | null = null;
  private isInterrupted: boolean = false;
  private hasActiveResponse: boolean = false;
  private queuedResponseCreate: boolean = false;
  private isIntentionalDisconnect: boolean = false;
  private baseInstructions: string = "";
  private iceGraceTimer: ReturnType<typeof setTimeout> | null = null;
  private memoryUpdateTimer: ReturnType<typeof setTimeout> | null = null;
  private lastMemorySignature: string = "";
  private lastCompletedTranscript: string = "";
  private lastInputTranscript: string = "";
  /** Bumped on every connect()/disconnect(); a connect attempt whose generation is stale aborts. */
  private connectGeneration: number = 0;
  /**
   * Luma's audio is still playing (WebRTC output buffer). Generation
   * (response.done) usually finishes seconds before playback does.
   */
  private outputBufferActive: boolean = false;
  /** "server": OpenAI VAD (Luma silent). "manual": VAD off, local detector + transcript (Luma talking). */
  private vadMode: "server" | "manual" = "server";
  private vadSyncTimer: ReturnType<typeof setTimeout> | null = null;
  private pendingManualCommits: number = 0;
  private manualCommitTimer: ReturnType<typeof setTimeout> | null = null;
  private micMeter: {
    ctx: AudioContext;
    timer: ReturnType<typeof setInterval>;
    detector: LocalSpeechDetector;
  } | null = null;
  private quietMs: number = 0;
  private lastBufferClearAt: number = 0;
  /** User turns heard by VAD, awaiting a decision (keyed by conversation item id). */
  private turns: Map<
    string,
    {
      bargeIn: boolean;
      startMs: number | null;
      responded: boolean;
      timer: ReturnType<typeof setTimeout> | null;
    }
  > = new Map();
  /** Tool calls currently executing; their outputs share ONE follow-up response.create. */
  private inFlightToolCalls: number = 0;
  private pendingMemoryState: {
    placedItems: string[];
    dimensions?: { widthInches: number; lengthInches: number; heightInches?: number };
    activeShelf?: string | null;
    selectedObject?: string | null;
    roomType?: string;
    projectName?: string;
  } | null = null;

  constructor(callbacks: RealtimeClientCallbacks = {}) {
    this.callbacks = callbacks;
  }

  public async connect(
    projectContext?: any,
    prefetchedSession?: PrefetchedRealtimeSession | null
  ): Promise<void> {
    // Only one live session per client and per tab: drop any previous peer
    // connection of this client and any other client's session first.
    const gen = ++this.connectGeneration;
    this.releaseTransport();
    VoiceCoordinator.claimRealtime(this);
    const isStale = () => gen !== this.connectGeneration || this.isIntentionalDisconnect;
    let pc: RTCPeerConnection | null = null;
    try {
      this.isIntentionalDisconnect = false;
      this.hasActiveResponse = false;
      this.queuedResponseCreate = false;
      this.inFlightToolCalls = 0;
      this.callbacks.onStatusChange?.("connecting");

      // Synchronously unlock and prepare audio element during user gesture to avoid autoplay block
      if (typeof document !== "undefined") {
        if (!this.audioEl) {
          this.audioEl = document.createElement("audio");
          this.audioEl.autoplay = true;
          this.audioEl.style.display = "none";
          this.audioEl.dataset.lumaRealtime = "1";
          document.body.appendChild(this.audioEl);
        }
        this.audioEl.play().catch(() => {});
      }

      // 0. Fastest path: the page already built the whole connection in the
      // background. Adopt it and only attach the mic.
      const standby = RealtimeStandby.take(
        (projectContext as any)?.projectId || (projectContext as any)?.id,
      );
      if (standby) {
        pc = standby.pc;
        await this.adoptStandby(standby, isStale);
        return;
      }

      // 1. Run session initialization (unless pre-warmed) and microphone capture in parallel
      const sessionPromise = prefetchedSession?.value
        ? Promise.resolve(prefetchedSession)
        : fetch(kitchenApiUrl("/ai/realtime-session"), {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              projectContext,
              projectId: (projectContext as any)?.projectId || (projectContext as any)?.id,
            }),
          }).then(async (res) => {
            if (!res.ok) {
              const errorData = await res.json().catch(() => ({}));
              throw new Error(errorData.details || errorData.error || "Failed to initialize Realtime session");
            }
            const data = await res.json();
            return {
              value: data.value || data.client_secret?.value,
              dbSessionId: data.dbSessionId,
              systemInstructions: data.systemInstructions,
              model: data.session?.model,
            } as PrefetchedRealtimeSession;
          });

      const micPromise = navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      // Wait for ephemeral key (0ms when pre-warmed) so we can start SDP handshake immediately in parallel with mic capture
      const sessionData = await sessionPromise;
      if (isStale()) {
        micPromise.then((s) => s.getTracks().forEach((t) => t.stop())).catch(() => {});
        return;
      }
      if (sessionData?.dbSessionId) {
        this.callbacks.onSessionReady?.({ dbSessionId: sessionData.dbSessionId });
      }
      const ephemeralKey = sessionData?.value;
      if (!ephemeralKey) {
        micPromise.then((s) => s.getTracks().forEach((t) => t.stop())).catch(() => {});
        throw new Error("Missing ephemeral client_secret in session response");
      }
      if (typeof sessionData.systemInstructions === "string") {
        this.baseInstructions = sessionData.systemInstructions;
      }

      // 2. Initialize PeerConnection with pre-allocated ICE candidate pool + sendrecv audio transceiver
      // Using a transceiver lets us send the SDP offer immediately without waiting for getUserMedia()
      pc = new RTCPeerConnection({
        iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
        iceCandidatePoolSize: 4,
      });
      this.pc = pc;

      const audioTransceiver = pc.addTransceiver("audio", {
        direction: "sendrecv",
      });

      // 3. Connection-state + audio output handlers
      this.installPeerHandlers(pc);

      // 4. Data Channel for events, VAD, captions & function calls
      this.dc = pc.createDataChannel("oai-events");
      this.setupDataChannel(this.dc);

      // 5. WebRTC SDP Handshake in parallel with microphone acquisition
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      if (isStale()) {
        this.abandonAttempt(pc, micPromise);
        return;
      }

      const sdpFetchPromise = fetch(realtimeCallsUrl(sessionData.model), {
        method: "POST",
        body: offer.sdp,
        headers: {
          Authorization: `Bearer ${ephemeralKey}`,
          "Content-Type": "application/sdp",
        },
      }).then(async (res) => {
        if (res.status === 404) {
          return fetch("https://api.openai.com/v1/realtime?model=gpt-4o-realtime-preview", {
            method: "POST",
            body: offer.sdp,
            headers: {
              Authorization: `Bearer ${ephemeralKey}`,
              "Content-Type": "application/sdp",
            },
          });
        }
        return res;
      });

      const [sdpResponse, localStream] = await Promise.all([sdpFetchPromise, micPromise]);
      if (isStale()) {
        localStream.getTracks().forEach((t) => t.stop());
        this.abandonAttempt(pc);
        return;
      }

      this.localStream = localStream;
      const micTrack = localStream.getAudioTracks()[0];
      if (micTrack) {
        micTrack.enabled = !this.micHeld;
        await audioTransceiver.sender.replaceTrack(micTrack);
      }
      this.startMicMeter(localStream);

      if (!sdpResponse.ok) {
        const sdpErr = await sdpResponse.text();
        throw new Error(`OpenAI SDP handshake failed (${sdpResponse.status}): ${sdpErr}`);
      }

      const answerSdp = await sdpResponse.text();
      if (isStale()) {
        this.abandonAttempt(pc);
        return;
      }
      await pc.setRemoteDescription({
        type: "answer",
        sdp: answerSdp,
      });

      // The session only works once ICE/DTLS connect and the data channel
      // opens. Reporting "connected / listening" right after the SDP answer
      // left users talking into a dead line when a firewall blocked WebRTC
      // media, so stay "connecting" until the channel opens, and fail with a
      // clear reason if it never does.
      this.armChannelOpenTimeout(pc);
    } catch (err: any) {
      if (isStale()) {
        // A newer connect()/disconnect() superseded this attempt; stay silent.
        if (pc) this.abandonAttempt(pc);
        return;
      }
      console.warn("Realtime WebRTC connection notice:", err);
      this.callbacks.onStatusChange?.("error");
      this.callbacks.onError?.(err);
      this.disconnect();
      throw err;
    }
  }

  private requestMic(): Promise<MediaStream> {
    return navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
  }

  /**
   * Take over a connection the page opened in the background: the session is
   * already live, so Luma is ready now; the mic is attached as soon as the
   * browser hands it over (no renegotiation).
   */
  private async adoptStandby(t: StandbyTransport, isStale: () => boolean): Promise<void> {
    const micPromise = this.requestMic();
    micPromise.catch(() => {});
    const pc = t.pc;
    this.pc = pc;
    if (typeof t.session.systemInstructions === "string") {
      this.baseInstructions = t.session.systemInstructions;
    }
    if (t.session.dbSessionId) {
      this.callbacks.onSessionReady?.({ dbSessionId: t.session.dbSessionId });
    }
    this.installPeerHandlers(pc);
    if (this.audioEl && t.remoteStream) {
      this.audioEl.srcObject = t.remoteStream;
      this.audioEl.play().catch(() => {});
    }
    this.dc = t.dc;
    this.setupDataChannel(t.dc);
    this.callbacks.onStatusChange?.("connected");
    this.callbacks.onListeningChange?.(true);
    // The channel is already open, so onopen will not fire again.
    if (t.dc.readyState === "open") this.handleChannelOpen(t.dc);

    const localStream = await micPromise;
    if (isStale()) {
      localStream.getTracks().forEach((track) => track.stop());
      return;
    }
    this.localStream = localStream;
    const micTrack = localStream.getAudioTracks()[0];
    if (micTrack) {
      micTrack.enabled = !this.micHeld;
      await t.transceiver.sender.replaceTrack(micTrack);
    }
    this.startMicMeter(localStream);
  }

  private installPeerHandlers(pc: RTCPeerConnection): void {
    const ownPc = pc;
    pc.onconnectionstatechange = () => {
      if (this.isIntentionalDisconnect || this.pc !== ownPc) return;
      const state = this.pc?.connectionState;
      if (state === "connected") {
        if (this.iceGraceTimer) {
          clearTimeout(this.iceGraceTimer);
          this.iceGraceTimer = null;
        }
        return;
      }
      if (state === "failed" || state === "closed") {
        if (this.iceGraceTimer) {
          clearTimeout(this.iceGraceTimer);
          this.iceGraceTimer = null;
        }
        this.isSpeaking = false;
        this.isListening = false;
        this.hasActiveResponse = false;
        this.callbacks.onSpeakingChange?.(false);
        this.callbacks.onListeningChange?.(false);
        this.callbacks.onStatusChange?.("closed");
      } else if (state === "disconnected" && !this.iceGraceTimer) {
        // Allow brief ICE recovery window before declaring connection lost
        this.iceGraceTimer = setTimeout(() => {
          this.iceGraceTimer = null;
          if (!this.isIntentionalDisconnect && this.pc?.connectionState === "disconnected") {
            this.isSpeaking = false;
            this.isListening = false;
            this.hasActiveResponse = false;
            this.callbacks.onSpeakingChange?.(false);
            this.callbacks.onListeningChange?.(false);
            this.callbacks.onStatusChange?.("closed");
          }
        }, 2500);
      }
    };

    pc.ontrack = (event) => {
      if (this.pc !== ownPc) return;
      if (this.audioEl && event.streams[0]) {
        this.audioEl.srcObject = event.streams[0];
        this.audioEl.play().catch((err) => {
          console.warn("WebRTC audio track playback delayed:", err);
        });
      }
    };
  }

  /** Close a superseded connect attempt without touching a newer one. */
  private abandonAttempt(pc: RTCPeerConnection, micPromise?: Promise<MediaStream>): void {
    micPromise?.then((s) => s.getTracks().forEach((t) => t.stop())).catch(() => {});
    if (this.pc === pc) {
      this.releaseTransport();
    } else {
      try {
        pc.close();
      } catch {}
    }
  }

  /** Close this client's peer connection, data channel and mic without firing callbacks. */
  private releaseTransport(): void {
    this.stopMicMeter();
    this.outputBufferActive = false;
    this.vadMode = "server";
    this.pendingManualCommits = 0;
    if (this.vadSyncTimer) {
      clearTimeout(this.vadSyncTimer);
      this.vadSyncTimer = null;
    }
    if (this.manualCommitTimer) {
      clearTimeout(this.manualCommitTimer);
      this.manualCommitTimer = null;
    }
    if (this.dc) {
      const dc = this.dc;
      this.dc = null;
      dc.onopen = null;
      dc.onclose = null;
      dc.onmessage = null;
      try {
        dc.close();
      } catch {}
    }
    if (this.pc) {
      const pc = this.pc;
      this.pc = null;
      pc.onconnectionstatechange = null;
      pc.ontrack = null;
      try {
        pc.close();
      } catch {}
    }
    if (this.localStream) {
      this.localStream.getTracks().forEach((t) => t.stop());
      this.localStream = null;
    }
    if (this.audioEl) {
      try {
        this.audioEl.srcObject = null;
      } catch {}
    }
  }

  /**
   * Ask the model to speak. Never sends a second response.create while one is
   * active or while tool calls are still running (that is what produced
   * overlapping / repeated answers); it queues exactly one instead.
   */
  /** Set once the current reply was cut off for not being English. */
  private englishGuardFired = false;
  /** Body for the queued response.create, when it is a scripted line. */
  private queuedResponseBody: Record<string, any> | null = null;

  /** Stop the current answer and silence what was already sent. */
  private cancelActiveResponse(): void {
    if (!this.dc || this.dc.readyState !== "open") return;
    try {
      this.dc.send(JSON.stringify({ type: "response.cancel" }));
      this.dc.send(JSON.stringify({ type: "output_audio_buffer.clear" }));
    } catch {}
  }

  /** Say the fixed English-only line (used for non-English turns or replies). */
  private speakEnglishOnly(): void {
    this.callbacks.onTranscriptDelta?.(ENGLISH_ONLY_REPLY);
    this.requestResponse({
      max_output_tokens: 80,
      tool_choice: "none",
      instructions: `English only. Say exactly, in natural American English and nothing else: ${JSON.stringify(ENGLISH_ONLY_REPLY)}`,
    });
  }

  private requestResponse(response: Record<string, any> = { max_output_tokens: 380 }): void {
    if (!this.dc || this.dc.readyState !== "open") return;
    if (this.hasActiveResponse || this.inFlightToolCalls > 0) {
      this.queuedResponseCreate = true;
      // A scripted line (e.g. the English-only reply) keeps its instructions.
      if (response.instructions) this.queuedResponseBody = response;
      return;
    }
    try {
      this.dc.send(JSON.stringify({ type: "response.create", response }));
      // Optimistic: response.created arrives a round-trip later.
      this.hasActiveResponse = true;
    } catch {}
  }

  private channelOpenTimer: ReturnType<typeof setTimeout> | null = null;

  /** Fail the attempt if the data channel has not opened in time. */
  private armChannelOpenTimeout(pc: RTCPeerConnection): void {
    if (this.channelOpenTimer) clearTimeout(this.channelOpenTimer);
    this.channelOpenTimer = setTimeout(() => {
      this.channelOpenTimer = null;
      if (this.pc !== pc || this.isIntentionalDisconnect) return;
      if (this.dc && this.dc.readyState === "open") return;
      const err = new Error(
        "The live voice connection could not be established (the network may block WebRTC audio). You can keep using chat or send a voice message.",
      );
      console.warn("Realtime WebRTC connection notice:", err.message);
      this.callbacks.onStatusChange?.("error");
      this.callbacks.onError?.(err);
      this.disconnect();
    }, 12_000);
  }

  private handleChannelOpen(dc: RTCDataChannel): void {
    if (this.dc !== dc) return;
    if (this.channelOpenTimer) {
      clearTimeout(this.channelOpenTimer);
      this.channelOpenTimer = null;
    }
    if (this.localStream) this.callbacks.onListeningChange?.(true);
    if (this.pendingMemoryState) {
      const pending = this.pendingMemoryState;
      this.pendingMemoryState = null;
      this.updateCanvasMemory(pending, undefined, true);
    }
    this.callbacks.onStatusChange?.("connected");
    this.callbacks.onReady?.();
  }

  private setupDataChannel(dc: RTCDataChannel) {
    dc.onopen = () => this.handleChannelOpen(dc);

    dc.onclose = () => {
      if (this.dc !== dc) return;
      this.isSpeaking = false;
      this.isListening = false;
      this.callbacks.onSpeakingChange?.(false);
      this.callbacks.onListeningChange?.(false);
      this.callbacks.onStatusChange?.("closed");
    };

    dc.onmessage = async (event) => {
      if (this.dc !== dc) return;
      try {
        const msg = JSON.parse(event.data);
        this.handleServerEvent(msg);
      } catch (err) {
        console.error("Error parsing Realtime event:", err);
      }
    };
  }

  /**
   * Triggers an initial natural American-style greeting from Luma AI upon connection
   */
  public triggerInitialGreeting(greeting = DEFAULT_LUMA_GREETING): boolean {
    if (this.hasGreeted || !this.dc || this.dc.readyState !== "open") return false;
    try {
      this.dc.send(
        JSON.stringify({
          type: "response.create",
          response: {
            max_output_tokens: 80,
            instructions: `Natural American English only. Briskly and warmly say exactly: ${JSON.stringify(greeting)}`,
          },
        })
      );
      this.hasActiveResponse = true;
      this.hasGreeted = true;
      this.isInitialGreetingActive = true;
      if (this.greetingSafetyTimer) clearTimeout(this.greetingSafetyTimer);
      this.greetingSafetyTimer = setTimeout(() => {
        this.isInitialGreetingActive = false;
        this.greetingSafetyTimer = null;
      }, 4500);
      return true;
    } catch (err) {
      this.isInitialGreetingActive = false;
      console.warn("Could not trigger initial greeting:", err);
      return false;
    }
  }

  /** Mute/unmute the outgoing mic without renegotiating (used while connecting-time speech is handed over). */
  public holdMic(held: boolean): void {
    this.micHeld = held;
    this.localStream?.getAudioTracks().forEach((t) => {
      t.enabled = !held;
    });
  }

  /**
   * Hand over words the user spoke BEFORE the session was ready (captured
   * locally while connecting). They are answered as a normal voice turn and
   * the intro greeting is skipped, so nothing the user said is lost.
   */
  public sendEarlyUtterance(text: string): boolean {
    const clean = text.trim();
    if (!clean) return false;
    this.hasGreeted = true;
    this.isInitialGreetingActive = false;
    const sent = this.sendTextMessage(clean);
    if (sent && clean !== this.lastInputTranscript) {
      this.lastInputTranscript = clean;
      this.callbacks.onUserInputTranscript?.(clean);
    }
    return sent;
  }

  /**
   * Tell the model about something the app did on its own (e.g. generated
   * designs it was asked for), then let it answer in one short sentence.
   */
  public sendContextNote(text: string): boolean {
    const clean = text.trim();
    if (!clean || !this.dc || this.dc.readyState !== "open") return false;
    try {
      this.dc.send(
        JSON.stringify({
          type: "conversation.item.create",
          item: {
            type: "message",
            role: "system",
            content: [{ type: "input_text", text: clean }],
          },
        })
      );
      this.requestResponse({ max_output_tokens: 200 });
      return true;
    } catch (err) {
      console.warn("Could not send Realtime context note:", err);
      return false;
    }
  }

  /**
   * Send a typed text message directly into the live Realtime conversation.
   */
  public sendTextMessage(text: string): boolean {
    const clean = text.trim();
    if (!clean || !this.dc || this.dc.readyState !== "open") return false;
    try {
      if (this.hasActiveResponse) {
        this.interrupt();
      }
      this.isInterrupted = false;
      this.restoreIncomingAudio();
      this.dc.send(
        JSON.stringify({
          type: "conversation.item.create",
          item: {
            type: "message",
            role: "user",
            content: [{ type: "input_text", text: clean }],
          },
        })
      );
      this.dc.send(
        JSON.stringify({
          type: "response.create",
          response: { max_output_tokens: 380 },
        })
      );
      this.hasActiveResponse = true;
      this.queuedResponseCreate = false;
      return true;
    } catch (err) {
      console.warn("Could not send Realtime text message:", err);
      return false;
    }
  }

  /**
   * Mute or unmute incoming Realtime speaker output without tearing down the session.
   */
  public setSpeakerMuted(muted: boolean): void {
    this.isSpeakerMuted = muted;
    if (this.audioEl) {
      this.audioEl.muted = muted;
    }
  }

  /**
   * Server VAD while Luma is silent; manual (VAD off) while she is talking or
   * about to. Switching to manual is immediate; back to server is debounced so
   * a tool follow-up right after response.done does not flap the session.
   */
  private syncVadMode(): void {
    const want: "server" | "manual" =
      this.outputBufferActive || this.hasActiveResponse ? "manual" : "server";
    if (want === this.vadMode) {
      if (this.vadSyncTimer) {
        clearTimeout(this.vadSyncTimer);
        this.vadSyncTimer = null;
      }
      return;
    }
    // Never cut a server-detected user turn in half.
    if (want === "manual" && this.isListening) return;
    const apply = () => {
      this.vadSyncTimer = null;
      const now: "server" | "manual" =
        this.outputBufferActive || this.hasActiveResponse ? "manual" : "server";
      if (now === this.vadMode || !this.dc || this.dc.readyState !== "open") return;
      if (now === "server" && this.micMeter?.detector.isActive) {
        // The user is mid-sentence: send what we have for checking first.
        this.micMeter.detector.reset();
        this.localSpeechEnded(1000);
      }
      try {
        this.dc.send(
          JSON.stringify({
            type: "session.update",
            session: {
              type: "realtime",
              audio: { input: { turn_detection: now === "manual" ? null : { ...SERVER_TURN_DETECTION } } },
            },
          }),
        );
        // Start each mode with a clean input buffer (no stale noise).
        if (this.pendingManualCommits === 0) {
          this.dc.send(JSON.stringify({ type: "input_audio_buffer.clear" }));
          this.lastBufferClearAt = Date.now();
        }
      } catch {
        return;
      }
      this.vadMode = now;
      this.micMeter?.detector.reset();
      this.quietMs = 0;
    };
    if (this.vadSyncTimer) clearTimeout(this.vadSyncTimer);
    this.vadSyncTimer = null;
    if (want === "manual") apply();
    else this.vadSyncTimer = setTimeout(apply, 300);
  }

  /** Mic level meter feeding the local detector (only acts while Luma talks). */
  private startMicMeter(stream: MediaStream): void {
    this.stopMicMeter();
    const AC: typeof AudioContext | undefined =
      typeof window !== "undefined"
        ? (window as any).AudioContext || (window as any).webkitAudioContext
        : undefined;
    if (!AC) return;
    try {
      const ctx = new AC();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      source.connect(analyser);
      ctx.resume().catch(() => {});
      const buf = new Float32Array(analyser.fftSize);
      const detector = new LocalSpeechDetector();
      const TICK = 30;
      const timer = setInterval(() => {
        analyser.getFloatTimeDomainData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
        const db = 10 * Math.log10(sum / buf.length + 1e-12);
        this.onMicLevel(db, TICK);
      }, TICK);
      this.micMeter = { ctx, timer, detector };
    } catch {
      this.micMeter = null;
    }
  }

  private stopMicMeter(): void {
    if (!this.micMeter) return;
    clearInterval(this.micMeter.timer);
    this.micMeter.ctx.close().catch(() => {});
    this.micMeter = null;
  }

  private onMicLevel(levelDb: number, dtMs: number): void {
    const meter = this.micMeter;
    if (!meter || this.micHeld) return;
    const ev = meter.detector.feed(levelDb, dtMs);
    if (this.vadMode !== "manual") return;
    if (ev?.type === "start") this.localSpeechStarted();
    else if (ev?.type === "end") this.localSpeechEnded(ev.speechMs);
    // While Luma talks, keep the server-side input buffer short so a commit
    // only carries the snippet being checked (and no paid-for room noise).
    if (!meter.detector.isActive) {
      this.quietMs += dtMs;
      if (
        this.quietMs >= 700 &&
        this.pendingManualCommits === 0 &&
        Date.now() - this.lastBufferClearAt >= 1500 &&
        this.dc?.readyState === "open"
      ) {
        try {
          this.dc.send(JSON.stringify({ type: "input_audio_buffer.clear" }));
        } catch {}
        this.lastBufferClearAt = Date.now();
      }
    } else {
      this.quietMs = 0;
    }
  }

  /** Possible speech while Luma talks: duck her, never cut her yet. */
  private localSpeechStarted(): void {
    this.isListening = true;
    this.callbacks.onListeningChange?.(true);
    this.duck(true);
  }

  /** The snippet ended: commit it so its transcript decides (see decideTurn). */
  private localSpeechEnded(speechMs: number): void {
    this.isListening = false;
    this.callbacks.onListeningChange?.(false);
    if (speechMs < 200 || !this.dc || this.dc.readyState !== "open") {
      this.duck(false);
      return;
    }
    try {
      this.dc.send(JSON.stringify({ type: "input_audio_buffer.commit" }));
    } catch {
      this.duck(false);
      return;
    }
    this.pendingManualCommits += 1;
    if (this.manualCommitTimer) clearTimeout(this.manualCommitTimer);
    this.manualCommitTimer = setTimeout(() => {
      this.manualCommitTimer = null;
      if (this.pendingManualCommits > 0) {
        this.pendingManualCommits = 0;
        this.duck(false);
      }
    }, 2000);
  }

  /** Lower (or restore) Luma's volume while a possible interruption is checked. */
  private duck(on: boolean): void {
    if (this.audioEl) this.audioEl.volume = on ? DUCK_VOLUME : 1;
  }

  /** Remove stray words (background voice, noise) so the model never answers them later. */
  private dropItem(itemId: string): void {
    if (itemId === "__turn" || !this.dc || this.dc.readyState !== "open") return;
    try {
      this.dc.send(JSON.stringify({ type: "conversation.item.delete", item_id: itemId }));
    } catch {}
  }

  /**
   * Decide what a finished user turn was, once its words are known
   * (`text === null`: transcription failed or timed out).
   */
  private decideTurn(itemId: string, text: string | null): void {
    const turn = this.turns.get(itemId);
    if (turn?.timer) clearTimeout(turn.timer);
    this.turns.delete(itemId);
    const bargeIn = turn?.bargeIn ?? false;
    const responded = turn?.responded ?? false;

    if (text === null) {
      // Words unknown: never cut Luma off on a guess; when idle, answer the audio.
      if (bargeIn) this.duck(false);
      else if (turn && !responded) this.requestResponse({});
      return;
    }

    const clean = text.trim();
    if (!hasRealWords(clean)) {
      // Noise, filler or a transcription hallucination.
      if (responded && this.hasActiveResponse && this.dc?.readyState === "open") {
        try {
          this.dc.send(JSON.stringify({ type: "response.cancel" }));
        } catch {}
      }
      this.dropItem(itemId);
      if (bargeIn) this.duck(false);
      return;
    }

    // English only: a turn in another language is never acted on; the
    // assistant answers with the fixed English line instead.
    if (isNonEnglish(clean) && !(bargeIn && isEchoOfAssistant(clean, this.currentTranscript))) {
      if (responded && this.hasActiveResponse) this.cancelActiveResponse();
      this.dropItem(itemId);
      if (bargeIn) this.interrupt();
      this.speakEnglishOnly();
      return;
    }

    // Luma may have finished by the time the words are known: then this is a
    // normal turn and only her own echo is filtered out.
    const lumaStillTalking = this.outputBufferActive || this.hasActiveResponse;
    if (
      bargeIn &&
      (lumaStillTalking
        ? !shouldInterruptFor(clean, this.currentTranscript)
        : isEchoOfAssistant(clean, this.currentTranscript))
    ) {
      // Background voice or Luma's own echo: she carries on at full volume.
      this.dropItem(itemId);
      this.duck(false);
      return;
    }

    if (clean !== this.lastInputTranscript) {
      this.lastInputTranscript = clean;
      this.callbacks.onUserInputTranscript?.(clean);
    }
    if (bargeIn) this.interrupt();
    if (!responded) this.requestResponse({});
  }

  private restoreIncomingAudio(): void {
    if (this.pc) {
      try {
        this.pc.getReceivers().forEach((r) => {
          if (r.track && r.track.kind === "audio") {
            r.track.enabled = true;
          }
        });
      } catch {}
    }
    if (this.audioEl) {
      this.audioEl.volume = 1;
      this.audioEl.muted = this.isSpeakerMuted;
      this.audioEl.play().catch(() => {});
    }
  }

  private flushQueuedResponse(): void {
    if (
      this.queuedResponseCreate &&
      !this.hasActiveResponse &&
      this.inFlightToolCalls === 0 &&
      this.dc &&
      this.dc.readyState === "open"
    ) {
      this.queuedResponseCreate = false;
      const body = this.queuedResponseBody;
      this.queuedResponseBody = null;
      // Cap post-tool spoken confirmation safely (~12-14s max speech) without truncating explanations
      this.requestResponse(body ?? { max_output_tokens: 380 });
    }
  }

  private async handleServerEvent(msg: any) {
    switch (msg.type) {
      case "response.created":
        this.hasActiveResponse = true;
        this.englishGuardFired = false;
        this.isInterrupted = false;
        this.currentTranscript = "";
        this.restoreIncomingAudio();
        this.syncVadMode();
        break;

      // Our own commit while Luma talks (manual mode): check the words.
      case "input_audio_buffer.committed":
        if (this.pendingManualCommits > 0 && msg.item_id) {
          this.pendingManualCommits -= 1;
          if (this.manualCommitTimer && this.pendingManualCommits === 0) {
            clearTimeout(this.manualCommitTimer);
            this.manualCommitTimer = null;
          }
          const itemId = msg.item_id;
          this.turns.set(itemId, {
            bargeIn: true,
            startMs: null,
            responded: false,
            timer: setTimeout(() => this.decideTurn(itemId, null), TRANSCRIPT_WAIT_MS),
          });
        }
        break;

      // Acoustic Speech Onset (User speaking / VAD). The server neither answers
      // nor interrupts on its own (create_response/interrupt_response=false):
      // speech during Luma's turn only ducks her until the words are checked
      // (see lib/voice/barge-in.ts), so background voices cannot cut her off.
      case "input_audio_buffer.speech_started": {
        this.isListening = true;
        this.callbacks.onListeningChange?.(true);
        const bargeIn = this.isSpeaking || this.outputBufferActive || this.hasActiveResponse;
        this.turns.set(msg.item_id || "__turn", {
          bargeIn,
          startMs: typeof msg.audio_start_ms === "number" ? msg.audio_start_ms : null,
          responded: false,
          timer: null,
        });
        if (bargeIn) this.duck(true);
        break;
      }

      case "input_audio_buffer.speech_stopped": {
        this.isListening = false;
        this.callbacks.onListeningChange?.(false);
        const itemId = msg.item_id || "__turn";
        let turn = this.turns.get(itemId);
        if (!turn) {
          turn = { bargeIn: false, startMs: null, responded: false, timer: null };
          this.turns.set(itemId, turn);
        }
        const durMs =
          typeof msg.audio_end_ms === "number" && turn.startMs !== null
            ? msg.audio_end_ms - turn.startMs
            : 0;
        // Luma idle and a real-length utterance: answer now (no transcript wait).
        if (
          !turn.bargeIn &&
          !this.isSpeaking &&
          !this.outputBufferActive &&
          !this.hasActiveResponse &&
          durMs >= IMMEDIATE_REPLY_MIN_MS
        ) {
          turn.responded = true;
          this.requestResponse({});
        }
        if (turn.timer) clearTimeout(turn.timer);
        turn.timer = setTimeout(() => this.decideTurn(itemId, null), TRANSCRIPT_WAIT_MS);
        this.syncVadMode();
        break;
      }

      // Assistant Audio Started (Beta + GA event names)
      case "response.audio.started":
      case "response.output_audio.started":
      case "output_audio_buffer.started":
      case "response.audio.delta":
      case "response.output_audio.delta":
        if (msg.type === "output_audio_buffer.started" && !this.isInterrupted) {
          this.outputBufferActive = true;
          this.syncVadMode();
        }
        if (this.isInterrupted) {
          if (this.audioEl) {
            this.audioEl.muted = true;
            try {
              this.audioEl.pause();
            } catch {}
          }
          if (this.pc) {
            try {
              this.pc.getReceivers().forEach((r) => {
                if (r.track && r.track.kind === "audio") {
                  r.track.enabled = false;
                }
              });
            } catch {}
          }
          return;
        }
        if (this.pc) {
          try {
            this.pc.getReceivers().forEach((r) => {
              if (r.track && r.track.kind === "audio") {
                r.track.enabled = true;
              }
            });
          } catch {}
        }
        if (this.audioEl) {
          this.audioEl.muted = this.isSpeakerMuted;
          this.audioEl.play().catch(() => {});
        }
        this.isSpeaking = true;
        this.callbacks.onSpeakingChange?.(true);
        break;

      // Assistant Audio Stopped (Beta + GA event names)
      // Playback finished / cleared: the only reliable "Luma is silent" signal over WebRTC.
      case "output_audio_buffer.stopped":
      case "output_audio_buffer.cleared":
        this.outputBufferActive = false;
        this.isSpeaking = false;
        this.callbacks.onSpeakingChange?.(false);
        this.syncVadMode();
        break;

      // Generation of audio finished (playback may continue for seconds).
      case "response.audio.done":
      case "response.output_audio.done":
        if (!this.outputBufferActive) {
          this.isSpeaking = false;
          this.callbacks.onSpeakingChange?.(false);
        }
        break;

      case "response.done":
        this.hasActiveResponse = false;
        this.isInitialGreetingActive = false;
        if (this.greetingSafetyTimer) {
          clearTimeout(this.greetingSafetyTimer);
          this.greetingSafetyTimer = null;
        }
        if (this.isSpeaking && !this.outputBufferActive) {
          this.isSpeaking = false;
          this.callbacks.onSpeakingChange?.(false);
        }
        this.flushQueuedResponse();
        this.syncVadMode();
        break;

      case "response.cancelled":
        this.hasActiveResponse = false;
        this.isInitialGreetingActive = false;
        if (this.greetingSafetyTimer) {
          clearTimeout(this.greetingSafetyTimer);
          this.greetingSafetyTimer = null;
        }
        if (!this.outputBufferActive) {
          this.isSpeaking = false;
          this.callbacks.onSpeakingChange?.(false);
        }
        this.flushQueuedResponse();
        this.syncVadMode();
        break;

      // Synchronized Live Captions / Transcript streaming (Beta + GA audio + text events)
      case "response.audio_transcript.delta":
      case "response.output_audio_transcript.delta":
      case "response.text.delta":
      case "response.output_text.delta":
        if (msg.delta) {
          this.currentTranscript += msg.delta;
          // Hard stop if the model starts speaking another language.
          if (
            !this.englishGuardFired &&
            this.currentTranscript.trim().length >= 12 &&
            isNonEnglish(this.currentTranscript)
          ) {
            this.englishGuardFired = true;
            this.cancelActiveResponse();
            this.currentTranscript = "";
            this.speakEnglishOnly();
            break;
          }
          this.callbacks.onTranscriptDelta?.(this.currentTranscript);
        }
        break;

      case "response.audio_transcript.done":
      case "response.output_audio_transcript.done":
      case "response.text.done":
      case "response.output_text.done": {
        const textOut = typeof msg.transcript === "string" ? msg.transcript : typeof msg.text === "string" ? msg.text : "";
        if (textOut) {
          const cleanAssistant = textOut.trim();
          if (cleanAssistant && cleanAssistant !== this.lastCompletedTranscript) {
            this.lastCompletedTranscript = cleanAssistant;
            this.currentTranscript = cleanAssistant;
            this.callbacks.onTranscriptComplete?.(cleanAssistant);
          }
        }
        break;
      }

      case "conversation.item.input_audio_transcription.completed":
        this.decideTurn(
          msg.item_id || "__turn",
          typeof msg.transcript === "string" ? msg.transcript : "",
        );
        break;

      case "conversation.item.input_audio_transcription.failed":
        this.decideTurn(msg.item_id || "__turn", null);
        break;

      // Function Calling / Tool Execution (Track names from output_item events)
      case "response.output_item.added":
        if (msg.item?.type === "function_call") {
          const callId = msg.item.call_id || msg.item.id;
          const name = msg.item.name;
          if (callId && name) {
            this.pendingToolCalls.set(callId, { name, callId });
          }
        }
        break;

      case "response.function_call_arguments.done": {
        const callId = msg.call_id;
        const pending = this.pendingToolCalls.get(callId);
        const name = msg.name || pending?.name;
        await this.executeToolFromEvent(callId, name, msg.arguments, "arguments.done");
        break;
      }

      case "response.output_item.done":
        if (msg.item?.type === "function_call") {
          const callId = msg.item.call_id || msg.item.id;
          const name = msg.item.name || this.pendingToolCalls.get(callId)?.name;
          await this.executeToolFromEvent(callId, name, msg.item.arguments, "output_item.done");
        }
        break;

      case "error":
        if (
          this.pendingManualCommits > 0 &&
          /commit|buffer too small|empty/i.test(`${msg.error?.code} ${msg.error?.message}`)
        ) {
          // Our snippet was too short to commit: nothing to check, Luma carries on.
          this.pendingManualCommits -= 1;
          if (this.pendingManualCommits === 0) this.duck(false);
          break;
        }
        if (msg.error?.code === "conversation_already_has_active_response") {
          this.hasActiveResponse = true;
          break;
        }
        this.hasActiveResponse = false;
        console.warn("OpenAI Realtime protocol warning:", msg.error);
        break;
    }
  }

  /**
   * Parses Realtime tool arguments resiliently, recovering from malformed JSON
   * (missing commas, trailing commas, unescaped inch marks like 36", or concatenated objects).
   */
  private safeParseToolArguments(rawArgs: unknown): Record<string, any> | null {
    if (rawArgs && typeof rawArgs === "object" && !Array.isArray(rawArgs)) {
      return rawArgs as Record<string, any>;
    }
    if (typeof rawArgs !== "string") {
      return rawArgs == null ? {} : null;
    }

    const trimmed = rawArgs.trim();
    if (!trimmed) return {};

    const tryParse = (candidate: string): Record<string, any> | null => {
      try {
        const parsed = JSON.parse(candidate);
        return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
      } catch {
        return null;
      }
    };

    const direct = tryParse(trimmed);
    if (direct) return direct;

    // Repair 1: Escape unescaped inch marks (e.g., 36"" or 24"x24"), trim trailing commas, and insert missing commas
    const repaired = trimmed
      .replace(/(\d+)"(?="|\s*[×xa-zA-Z])/g, '$1\\"')
      .replace(/,\s*([}\]])/g, "$1")
      .replace(/(["}\]\d]|true|false|null)\s+(?="[a-zA-Z0-9_]+?"\s*:)/g, "$1, ");

    const fromRepaired = tryParse(repaired);
    if (fromRepaired) return fromRepaired;

    // Repair 2: Extract first balanced JSON object when multiple objects are concatenated
    const startIdx = repaired.indexOf("{");
    if (startIdx !== -1) {
      let depth = 0;
      let inString = false;
      let escaped = false;
      for (let i = startIdx; i < repaired.length; i++) {
        const ch = repaired[i];
        if (escaped) {
          escaped = false;
          continue;
        }
        if (ch === "\\" && inString) {
          escaped = true;
          continue;
        }
        if (ch === '"') {
          inString = !inString;
          continue;
        }
        if (!inString) {
          if (ch === "{") depth++;
          else if (ch === "}") {
            depth--;
            if (depth === 0) {
              const balanced = tryParse(repaired.slice(startIdx, i + 1));
              if (balanced) return balanced;
              break;
            }
          }
        }
      }
    }

    // Repair 3: Best-effort flat key/value recovery for partially truncated JSON arguments
    const fallback: Record<string, any> = {};
    const kvRegex = /"([a-zA-Z0-9_]+)"\s*:\s*(?:"([^"\\]*(?:\\.[^"\\]*)*)"|(true|false|null|-?\d+(?:\.\d+)?))/g;
    let match: RegExpExecArray | null;
    while ((match = kvRegex.exec(repaired)) !== null) {
      const key = match[1];
      if (match[2] !== undefined) {
        fallback[key] = match[2];
      } else if (match[3] === "true") {
        fallback[key] = true;
      } else if (match[3] === "false") {
        fallback[key] = false;
      } else if (match[3] === "null") {
        fallback[key] = null;
      } else if (match[3] !== undefined) {
        fallback[key] = Number(match[3]);
      }
    }

    return Object.keys(fallback).length > 0 ? fallback : null;
  }

  /**
   * Executes a pending Realtime tool call once with safe argument parsing.
   */
  private async executeToolFromEvent(
    callId: string | undefined,
    name: string | undefined,
    rawArgs: unknown,
    sourceLabel: string
  ): Promise<void> {
    if (!callId || !name || this.executedToolCalls.has(callId)) return;

    const args = this.safeParseToolArguments(rawArgs);
    if (!args) {
      console.warn(`[Luma AI] Malformed tool arguments in ${sourceLabel} for ${name}:`, rawArgs);
      if (sourceLabel === "output_item.done" && !this.isInterrupted) {
        this.executedToolCalls.add(callId);
        this.sendFunctionOutput(callId, {
          success: false,
          message: "Could not parse tool parameters cleanly. Please retry cleanly.",
        });
      }
      return;
    }

    this.executedToolCalls.add(callId);
    console.log(`[Luma AI] Executing Realtime Tool (${sourceLabel}):`, name, args);

    const gen = this.connectGeneration;
    this.inFlightToolCalls += 1;
    try {
      if (this.callbacks.onToolCall) {
        const result = await this.callbacks.onToolCall({ callId, name, arguments: args });
        if (gen === this.connectGeneration) this.sendFunctionOutput(callId, result || { success: true });
      }
    } catch (toolErr) {
      console.warn(`Error executing realtime tool call from ${sourceLabel}:`, toolErr);
      if (!this.isInterrupted && gen === this.connectGeneration) {
        this.sendFunctionOutput(callId, {
          success: false,
          message: toolErr instanceof Error ? toolErr.message : "Tool execution failed.",
        });
      }
    } finally {
      if (gen === this.connectGeneration) {
        this.inFlightToolCalls = Math.max(0, this.inFlightToolCalls - 1);
        // All parallel tool calls of this turn are done: speak ONE confirmation.
        this.flushQueuedResponse();
      }
    }
  }

  /**
   * Send tool execution output back into the conversation
   */
  public sendFunctionOutput(callId: string, output: Record<string, any>): void {
    this.isInterrupted = false;
    if (this.dc && this.dc.readyState === "open") {
      this.dc.send(
        JSON.stringify({
          type: "conversation.item.create",
          item: {
            type: "function_call_output",
            call_id: callId,
            output: JSON.stringify(output),
          },
        })
      );
      // Cap post-tool spoken confirmation safely without truncating multi-sentence answers
      this.requestResponse({ max_output_tokens: 380 });
    }
  }

  /**
   * Synchronize dynamic workspace state via session.update (replaces [LIVE WORKSPACE STATE]
   * without piling up stale system messages in conversation history).
   */
  public updateCanvasMemory(
    placedItemsOrState:
      | string[]
      | {
          placedItems: string[];
          openings?: string[];
          dimensions?: { widthInches: number; lengthInches: number; heightInches?: number };
          activeShelf?: string | null;
          selectedObject?: string | null;
          roomType?: string;
          projectName?: string;
        },
    dimensions?: { widthInches: number; lengthInches: number },
    immediate: boolean = false
  ): void {
    const state = Array.isArray(placedItemsOrState)
      ? { placedItems: placedItemsOrState, openings: [], dimensions, activeShelf: null, selectedObject: null, roomType: undefined, projectName: undefined }
      : placedItemsOrState;

    if (!this.dc || this.dc.readyState !== "open") {
      this.pendingMemoryState = state;
      return;
    }

    if (this.memoryUpdateTimer) {
      clearTimeout(this.memoryUpdateTimer);
    }

    const pushUpdate = () => {
      this.memoryUpdateTimer = null;
      if (!this.dc || this.dc.readyState !== "open") return;
      try {
        const placedList =
          state.placedItems.length > 0 ? state.placedItems.join("; ") : "None (Empty canvas)";
        const openingsArr = Array.isArray(state.openings) ? state.openings : [];
        const openingsList =
          openingsArr.length > 0 ? openingsArr.join("; ") : "None";
        const dimW = state.dimensions?.widthInches || 168;
        const dimL = state.dimensions?.lengthInches || 144;
        const dimH = (state.dimensions as any)?.heightInches || 108;
        const selSummary = state.selectedObject || "None";
        // Deduplicate on persistent room + selection state (omit transient shelf toggles to keep KV cache warm)
        const signature = `${state.projectName || ""}|${state.roomType || ""}|${dimW}x${dimL}x${dimH}|${selSummary}|${placedList}|${openingsList}`;
        if (signature === this.lastMemorySignature) return;
        this.lastMemorySignature = signature;

        const stateBlock = `[LIVE WORKSPACE STATE]
- Project Name: ${state.projectName || "New Room Project"}
- Room Category: ${state.roomType || "kitchen"}
- Dimensions: ${dimW}" W × ${dimL}" L × ${dimH}" H
- Active Open Catalog Shelf: ${state.activeShelf || "None (Voice Orb)"}
- Selected Item: ${selSummary}
- Doors & Windows (${openingsArr.length}): ${openingsList}
- Active Placed Items (${state.placedItems.length}): ${placedList}
[/LIVE WORKSPACE STATE]`;

        if (this.baseInstructions) {
          const updatedInstructions = /\[LIVE WORKSPACE STATE\][\s\S]*?\[\/LIVE WORKSPACE STATE\]/.test(
            this.baseInstructions
          )
            ? this.baseInstructions.replace(
                /\[LIVE WORKSPACE STATE\][\s\S]*?\[\/LIVE WORKSPACE STATE\]/,
                stateBlock
              )
            : `${this.baseInstructions}\n\n${stateBlock}`;

          this.dc.send(
            JSON.stringify({
              type: "session.update",
              session: {
                type: "realtime",
                instructions: updatedInstructions,
              },
            })
          );
        }
      } catch (err) {
        console.warn("Could not push workspace session.update:", err);
      }
    };

    if (immediate) {
      pushUpdate();
    } else {
      // Throttle background workspace syncs so mid-conversation prompt KV cache isn't thrashing on every UI click
      // Never drop an update: if a response is in flight, retry shortly (and
      // push anyway after a few seconds) so the model never reasons about a
      // stale room after its own tool calls changed it.
      const tryPush = (attempt: number) => {
        if (!this.hasActiveResponse || attempt >= 8) {
          pushUpdate();
        } else {
          this.memoryUpdateTimer = setTimeout(() => tryPush(attempt + 1), 600);
        }
      };
      this.memoryUpdateTimer = setTimeout(() => tryPush(0), 1500);
    }
  }

  /**
   * Instant Barge-In / Interruption:
   * Mutes audio output immediately, disables incoming WebRTC audio tracks at the hardware level,
   * and cancels server response turn in 0ms.
   */
  public interrupt(): void {
    const wasSpeaking = this.isSpeaking || this.outputBufferActive;
    const hadResponse = this.hasActiveResponse;
    this.isInterrupted = true;
    if (this.audioEl) {
      this.audioEl.muted = true;
      try {
        this.audioEl.pause();
        this.audioEl.currentTime = 0;
      } catch {}
    }

    if (this.pc) {
      try {
        this.pc.getReceivers().forEach((r) => {
          if (r.track && r.track.kind === "audio") {
            r.track.enabled = false;
          }
        });
      } catch {}
    }

    this.isSpeaking = false;
    this.callbacks.onSpeakingChange?.(false);

    if (this.dc && this.dc.readyState === "open") {
      try {
        if (hadResponse) this.dc.send(JSON.stringify({ type: "response.cancel" }));
        // WebRTC: drop audio already queued on the server and truncate what the
        // model "said" to what the user actually heard.
        if (wasSpeaking) this.dc.send(JSON.stringify({ type: "output_audio_buffer.clear" }));
      } catch {}
    }
    this.outputBufferActive = false;
    this.syncVadMode();
  }

  /**
   * Toggle user microphone mute state
   */
  public setMicMuted(muted: boolean): void {
    if (this.localStream) {
      this.localStream.getAudioTracks().forEach((track) => {
        track.enabled = !muted;
      });
    }
    if (muted && this.dc && this.dc.readyState === "open") {
      try {
        this.dc.send(JSON.stringify({ type: "input_audio_buffer.clear" }));
      } catch {}
    }
  }

  /**
   * Disconnect and release all hardware resources
   */
  public disconnect(): void {
    this.connectGeneration += 1;
    this.inFlightToolCalls = 0;
    VoiceCoordinator.releaseRealtime(this);
    this.isIntentionalDisconnect = true;
    this.isInitialGreetingActive = false;
    this.hasActiveResponse = false;
    this.queuedResponseCreate = false;
    this.lastMemorySignature = "";
    if (this.greetingSafetyTimer) {
      clearTimeout(this.greetingSafetyTimer);
      this.greetingSafetyTimer = null;
    }
    if (this.iceGraceTimer) {
      clearTimeout(this.iceGraceTimer);
      this.iceGraceTimer = null;
    }
    if (this.channelOpenTimer) {
      clearTimeout(this.channelOpenTimer);
      this.channelOpenTimer = null;
    }
    if (this.memoryUpdateTimer) {
      clearTimeout(this.memoryUpdateTimer);
      this.memoryUpdateTimer = null;
    }
    this.interrupt();

    this.releaseTransport();

    if (this.audioEl) {
      try {
        this.audioEl.muted = true;
        this.audioEl.pause();
        this.audioEl.currentTime = 0;
        this.audioEl.srcObject = null;
        this.audioEl.src = "";
        if (this.audioEl.parentNode) {
          this.audioEl.parentNode.removeChild(this.audioEl);
        }
      } catch {}
      this.audioEl = null;
    }

    this.callbacks.onStatusChange?.("closed");
    this.callbacks.onListeningChange?.(false);
    this.callbacks.onSpeakingChange?.(false);
    this.pendingToolCalls.clear();
    this.executedToolCalls.clear();
    this.hasGreeted = false;
    this.micHeld = false;
    this.turns.forEach((t) => t.timer && clearTimeout(t.timer));
    this.turns.clear();
    // Voice closed: let the page build the next background connection.
    RealtimeStandby.poke();
  }
}

