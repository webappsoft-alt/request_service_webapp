/**
 * Single-voice guarantee for Luma AI (docs/voice_engine_specification.md §4.2).
 *
 * Every source of assistant speech goes through this module-level singleton:
 *  - exactly ONE Realtime (WebRTC) session may be alive per browser tab; claiming
 *    a new one tears down any previous session, so a React StrictMode double
 *    mount, a mode switch or a reconnect can never leave two agents talking.
 *  - HTML5 playback (TTS replies, voice-note replays) is exclusive: starting one
 *    stops the previous one and browser speech synthesis.
 */

export interface RealtimeVoiceSession {
  disconnect(): void;
  interrupt(): void;
}

let activeRealtime: RealtimeVoiceSession | null = null;
let activePlayback: HTMLAudioElement | null = null;

function stopElement(el: HTMLAudioElement | null): void {
  if (!el) return;
  try {
    el.pause();
    el.currentTime = 0;
  } catch {}
}

function cancelSynthesis(): void {
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {}
  }
}

export const VoiceCoordinator = {
  /** Make `session` the only live Realtime session; any other one is disconnected. */
  claimRealtime(session: RealtimeVoiceSession): void {
    if (activeRealtime && activeRealtime !== session) {
      const previous = activeRealtime;
      activeRealtime = null;
      try {
        previous.disconnect();
      } catch {}
    }
    activeRealtime = session;
  },

  releaseRealtime(session: RealtimeVoiceSession): void {
    if (activeRealtime === session) activeRealtime = null;
  },

  isActiveRealtime(session: RealtimeVoiceSession): boolean {
    return activeRealtime === session;
  },

  hasRealtime(): boolean {
    return activeRealtime !== null;
  },

  /** Stop any other HTML5 playback / speech synthesis before `el` starts. */
  claimPlayback(el: HTMLAudioElement): void {
    if (activePlayback && activePlayback !== el) stopElement(activePlayback);
    cancelSynthesis();
    activePlayback = el;
  },

  releasePlayback(el: HTMLAudioElement): void {
    if (activePlayback === el) activePlayback = null;
  },

  /** Silence everything that is not the live Realtime stream. */
  stopPlayback(): void {
    stopElement(activePlayback);
    activePlayback = null;
    cancelSynthesis();
  },

  /** Silence every voice, including the Realtime stream (barge-in / close). */
  interruptAll(): void {
    VoiceCoordinator.stopPlayback();
    try {
      activeRealtime?.interrupt();
    } catch {}
  },

  /** Test helper. */
  _reset(): void {
    activeRealtime = null;
    activePlayback = null;
  },
};
