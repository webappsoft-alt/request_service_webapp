# Voice Engine Specification (Legacy Design Targets)
## STT, TTS, VAD, Barge-In, Audio Streaming, and Accuracy Standards

> **As-built reference:** This document contains historical design targets and settings that no longer match the implemented voice paths. For the current models, VAD timings, fallbacks, tools, and limitations, see [ai_agent_readme.md](./ai_agent_readme.md). Do not treat the values below as current production configuration or verified SLAs.

**Document Status:** Legacy design specification  
**Component:** Luma AI Voice Engine  
**Module:** Kitchen, Bathroom & Home Remodeling Platform  
**Performance goals (not yet production-verified):** First audio within 1.5s after the user finishes speaking; mute assistant audio within 250ms of speech onset. Results depend on network and model latency.

---

## 1. Primary Speech Architecture: OpenAI Realtime API (WebRTC)

### 1.1 WebRTC Protocol Architecture
The conversational voice system uses the **OpenAI Realtime API over WebRTC** as its primary transport:
- **Audio Codec**: Opus audio at 24kHz, 16-bit mono.
- **Signaling Exchange**:
  1. The browser requests an ephemeral session token from the Next.js server via `POST /api/ai/realtime-session`.
  2. The server authenticates the user, generates a session with ephemeral credentials from OpenAI (`https://api.openai.com/v1/realtime/sessions`), and returns client configuration.
  3. The browser generates a WebRTC offer via `RTCPeerConnection`, sends it to OpenAI's WebRTC signaling endpoint, receives the remote answer SDP, and connects the audio and data channels.
  4. The permanent OpenAI API key is kept on the server and never exposed to the client.

```
Browser Client                    Next.js Backend                 OpenAI Realtime API
      │                                  │                                  │
      ├─── 1. POST /api/ai/session ─────►│                                  │
      │                                  ├── 2. POST /v1/realtime/sessions ─►│
      │                                  │◄── 3. Ephemeral client_secret ───┤
      │◄── 4. Return Ephemeral Token ────┤                                  │
      │                                                                     │
      ├─── 5. WebRTC SDP Offer (Direct Browser-to-Cloud Connection) ───────►│
      │◄── 6. WebRTC SDP Answer ────────────────────────────────────────────┤
      │                                                                     │
      │════════════════════ 7. Bidirectional 24kHz Audio Stream ════════════│
      │════════════════════ 8. Data Channel (Tools, Events, VAD) ═══════════│
```

### 1.2 Multi-Tier Fallback Pipeline
In the event that WebRTC is blocked by enterprise firewalls or network constraints:
1. **Tier 1 (Primary)**: OpenAI Realtime API via WebRTC (full duplex, cloud VAD, audio + data channels).
2. **Tier 2 (Secondary Fallback)**: Streaming HTTP chunked audio with OpenAI Whisper transcription, streamed GPT-4o tool generation, and streamed OpenAI TTS (`model: "tts-1"`, `voice: "nova"`).
3. **Tier 3 (Local Offline Fallback)**: Web Speech API recognition paired with browser SpeechSynthesis, activated only when external network connectivity is completely severed.

---

## 2. Voice Activity Detection (VAD) & Semantic Endpointing

### 2.1 Server-Side Endpointing
Realtime currently uses server-side VAD with a fixed silence interval. It does not inspect transcript grammar to adapt endpointing:

- **Server-Side Turn Detection**: Configured on the Realtime session:
  ```json
  {
    "turn_detection": {
      "type": "server_vad",
      "threshold": 0.55,
      "prefix_padding_ms": 250,
      "silence_duration_ms": 550
    }
  }
  ```
- The shorter silence interval reduces delay after a user finishes speaking. Users who pause mid-sentence can continue; server VAD determines when to submit the turn.

### 2.2 Domain-Specific Speech Vocabulary
The recognition pipeline injects a specialized dictionary into session configuration to ensure technical terms are transcribed accurately:
- **Kitchen Terms**: *shaker, slab, fluted, undermount, apron-front, lazy susan, pullout pantry, quartz, quartzite, calacatta, waterfall edge, induction cooktop, recirculating hood, CFM, toe kick*.
- **Bathroom Terms**: *vanity, alcove tub, freestanding soaking tub, frameless glass enclosure, linear drain, comfort-height elongated toilet, thermostatic valve, widespread faucet*.
- **Architectural & Spatial**: *perimeter wall, opening, cased opening, rough-in, sill height, elevation, floor plan, axonometric, orthographic projection, Three.js mesh, bounding box*.

---

## 3. Zero-Threshold Interruption & Acoustic Barge-In

### 3.1 Acoustic Onset Detection
Barge-in uses the Realtime server's `input_audio_buffer.speech_started` event rather than waiting for transcript text. On that event the client immediately mutes its output and sends `response.cancel`, including for short commands such as *"Stop"*, *"No"*, *"Wait"*, and *"Hold"*.

### 3.2 Interruption Lifecycle
When the user speaks while the assistant is producing audio:
1. **Immediate Client Mute**: The client audio sink is muted as soon as the server speech-onset event arrives.
2. **Server Cancellation**: The client sends a `response.cancel` event over the Realtime Data Channel:
   ```json
   { "type": "response.cancel" }
   ```
3. **Queue Truncation**: Any pending tool calls or audio buffers queued by the previous assistant turn are discarded.
4. **Clean State Reset**: The agent resets to the `listening` state without audible clicks, echo artifacts, or overlapping speech.

---

## 4. Single-Voice Output Specification

### 4.1 Vocal Profile & Persona
- **Engine**: OpenAI Realtime / TTS-1.
- **Realtime Voice Preset**: `"coral"` (warm and conversational).
- **Audio Output Rate**: 24kHz sample rate.
- **Style Guidelines**: Conversational, crisp, natural cadence with varied intonation and contractions. Keep turns concise without imposing a fixed word count.

### 4.2 Concurrency Prevention & Anti-Overlap Rules
To prevent multiple audio streams from playing simultaneously:
- A shared singleton audio coordinator (`VoiceCoordinator`, implemented in `lib/voice/voice-coordinator.ts`) governs all playback.
- Only one Realtime session may be alive per tab: `OpenAIRealtimeWebRTCClient.connect()` claims the coordinator, which disconnects any previous session, and every connect attempt carries a generation id so a superseded attempt never goes live.
- After tool calls, exactly one `response.create` is sent once all tool calls of the turn have finished, and never while a response is active.
- Regression tests: `lib/voice/__tests__/single-voice.test.ts`.
- Before any audio buffer is scheduled, `VoiceCoordinator.interruptAll()` is called:
  ```typescript
  export class VoiceCoordinator {
    private static currentAudio: HTMLAudioElement | null = null;
    private static rtcAudioElement: HTMLAudioElement | null = null;

    static interruptAll(): void {
      if (this.currentAudio) {
        this.currentAudio.pause();
        this.currentAudio.src = "";
        this.currentAudio = null;
      }
      if (this.rtcAudioElement) {
        this.rtcAudioElement.pause();
      }
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    }
  }
  ```

---

## 5. Synchronized Voice & Captions UI Architecture

### 5.1 Dual Representation (Speech + Live Captions)
The interface maintains synchronized visual feedback while preserving an uncluttered Voice Orb:

```
┌──────────────────────────────────────────────┐
│  ● Luma AI    Connected                      │
│                                              │
│             ┌───────────────┐                │
│             │   (Glowing    │                │
│             │     Orb)      │                │
│             └───────────────┘                │
│                 ||||||||                     │
│               (Soundwaves)                   │
│                                              │
│  ┌────────────────────────────────────────┐  │
│  │ "Placed the master bathroom suite."    │  │ ◄── Synchronized
│  │ Live transcript & captions stream      │  │     Captions Drawer
│  └────────────────────────────────────────┘  │
│                                              │
│     [Volume Mute]   [Red Mic]   [Close]      │
└──────────────────────────────────────────────┘
```

- **Speech-Synchronized Captioning**: As audio streams to the user, words illuminate in real time inside the transcript drawer.
- **Collapsible Drawer**: Users can minimize the transcript drawer to leave only the glowing orb and soundwave visualizer visible.

---

## 6. Performance Benchmarks & Engineering Targets (SLAs)

The following metrics represent target performance requirements to be verified through automated benchmarking:

| Benchmark Metric | Target Requirement | Measurement Methodology |
|---|---|---|
| **WebRTC First Audio** | < 1.5s | Timestamp from user turn end to first audio packet received |
| **Barge-In Response**| < 250ms | Time from acoustic speech onset to local audio mute; includes server VAD and network time |
| **Speech Intent Accuracy** | > 95% | Benchmark across 500 test architectural voice commands |
| **Single-Word Barge-In**| < 250ms | Time from *"Stop"*, *"Cancel"*, or *"Wait"* onset to local mute |
| **Audio Concurrency Violation**| 0 instances | Dual-voice detection tests across rapid interruption cycles |
| **Session Reconnection Time** | < 1500ms | Automatic ICE restart upon network drop |

