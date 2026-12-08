/**
 * Barge-in policy: when may something the mic hears cut Luma off?
 *
 * Measured against the live Realtime API (server VAD + far_field noise
 * reduction, streamed in real time): fan hum, typing, coughs, laughing, door
 * bangs, dishes, music and dog barks never opened a turn. What DID open turns,
 * at every threshold, was other people's speech (a TV, someone in the room)
 * and quiet voices. VAD cannot tell who is talking, so the old behaviour
 * ("any speech_started instantly cuts Luma and cancels her answer") let any
 * background voice interrupt her.
 *
 * Now speech during Luma's turn only ducks her volume. Once the words are
 * transcribed (~350ms with gpt-4o-mini-transcribe) she is interrupted only if
 * they are addressed to her; otherwise she carries on at full volume and the
 * stray words are dropped from the conversation.
 */

import { isWhisperHallucination } from "@/modules/kitchen-rooms/lib/voice/transcript-normalizer";

/**
 * Server turn detection used while Luma is SILENT (fast, neural VAD).
 * Measured live: far_field NR + server_vad ignores fan, typing, coughs, dishes,
 * music and barks; threshold 0.65 still hears quietly spoken commands. The
 * client decides when to answer (create_response=false).
 *
 * While Luma is TALKING the client switches server turn detection OFF: over
 * WebRTC the server clears her audio on every VAD speech start even with
 * interrupt_response=false (verified live), so any voice or loud noise would
 * cut her off. A local detector + transcript check decides instead.
 */
export const SERVER_TURN_DETECTION = {
  type: "server_vad",
  threshold: 0.65,
  // Keep the first word and let the user pause briefly mid-sentence
  // without the command being cut in two (500ms split accented,
  // slower speech into half-sentences).
  prefix_padding_ms: 500,
  silence_duration_ms: 800,
  create_response: false,
  interrupt_response: false,
} as const;

/**
 * The vocabulary prompt sessions used to send to the transcriber. It is no
 * longer sent (on noise the model echoed it or invented design sentences);
 * kept so a transcript echoing it is still recognised as noise.
 */
export const TRANSCRIPTION_PROMPT =
  "Kitchen and bathroom remodeling voice commands: room design, templates, cabinets, countertops, flooring, ceiling, island, sink, vanity, shower, bathtub, European, Asian, Scandinavian, L-shape, U-shape, doors, windows, 2D, 3D.";

/** Luma's playback volume while she might be being interrupted. */
export const DUCK_VOLUME = 0.35;
/** If no transcript arrives within this long after the user stops, decide without it. */
export const TRANSCRIPT_WAIT_MS = 2500;
/** When Luma is idle, a turn at least this long (VAD audio, incl. padding) is answered at once. */
export const IMMEDIATE_REPLY_MIN_MS = 1200;

const CONTROL =
  /\b(stop|wait|hold on|hang on|pause|cancel|enough|quiet|shush|shut up|never ?mind|no|nope|not that|wrong|actually|sorry|excuse me|hey|hi|hello|luma|okay|ok|yes|yeah|yep|sure|thanks|thank you|go ahead|continue|repeat|again|what|why|how|which|where|can you|could you|would you|will you|please|i want|i'd like|i would like|i need|let's|let me|show me|tell me|do it|undo|redo)\b/i;

const DESIGN =
  /\b(cabinets?|sinks?|island|walls?|counter(top)?s?|fridge|refrigerator|oven|stove|cooktop|microwave|dishwasher|hood|chimney|windows?|doors?|floor(ing)?|tiles?|ceiling|colou?rs?|white|black|grey|gray|blue|green|wood|oak|walnut|marble|granite|quartz|finish|handles?|knobs?|shelf|shelves|lights|lighting|lamps?|pendants?|paint(ing)?s?|table|chairs?|stools?|vanity|shower|tub|bathtub|toilet|mirror|plants?|flowers?|decor|rug|design|room|kitchen|bathroom|layout|template|style|modern|classic|shaker|l-?shape|u-?shape|move|add|remove|delete|place|put|make|change|swap|replace|rotate|bigger|smaller|wider|narrower|taller|shorter|longer|left|north|south|east|west|corner|center|centre|inches?|feet|foot|budget|price|cost|estimate|2d|3d|view|camera|zoom)\b/i;

function words(s: string): string[] {
  return s.toLowerCase().replace(/[^a-z0-9' ]+/g, " ").split(/\s+/).filter(Boolean);
}

/** True when `heard` is mostly Luma's own words coming back through the speakers. */
export function isEchoOfAssistant(heard: string, assistantSaid: string): boolean {
  const h = words(heard);
  const a = new Set(words(assistantSaid));
  if (h.length < 3 || a.size === 0) return false;
  const overlap = h.filter((w) => a.has(w)).length / h.length;
  return overlap >= 0.8;
}

/**
 * On pure noise gpt-4o-mini-transcribe returns its own prompt ("Kitchen and
 * bathroom remodeling voice commands: ...") — seen live on a cough and a TV.
 */
export function isPromptEcho(text: string): boolean {
  const h = words(text);
  if (h.length < 4) return false;
  const p = new Set(words(TRANSCRIPTION_PROMPT));
  return h.filter((w) => p.has(w)).length / h.length >= 0.6;
}

/** Real words (not silence, filler or a known transcription hallucination). */
export function hasRealWords(text: string): boolean {
  const clean = (text || "").trim();
  if (!clean || isWhisperHallucination(clean) || isPromptEcho(clean)) return false;
  const alnum = clean.replace(/[^a-z0-9]/gi, "");
  if (alnum.length < 2) return false;
  return !/^(?:uh+|um+|hm+|mm+|ah+|oh+|er+|huh)$/i.test(alnum);
}

/**
 * Should words heard WHILE Luma was talking interrupt her?
 * Yes for commands, questions, answers and design requests; no for background
 * chatter (TV, other people) and for her own echo.
 */
export function shouldInterruptFor(heard: string, assistantSaid = ""): boolean {
  if (!hasRealWords(heard)) return false;
  if (isEchoOfAssistant(heard, assistantSaid)) return false;
  return CONTROL.test(heard) || DESIGN.test(heard);
}

/**
 * Lightweight speech detector on the (echo-cancelled, noise-suppressed) mic
 * level, used only while Luma talks. It can be fooled by loud noise — that is
 * fine: a detection only ducks Luma and sends the snippet for transcription;
 * the transcript decides whether she is actually interrupted.
 */
export class LocalSpeechDetector {
  private floorDb = -60;
  private active = false;
  private aboveMs = 0;
  private belowMs = 0;
  private activeMs = 0;

  constructor(
    private readonly opts = { onsetMs: 150, hangMs: 400, maxMs: 8000, riseDb: 12, minDb: -55 },
  ) {}

  get isActive(): boolean {
    return this.active;
  }

  /** Feed one level reading (dBFS) covering `dtMs`. */
  feed(levelDb: number, dtMs: number): { type: "start" } | { type: "end"; speechMs: number } | null {
    const { onsetMs, hangMs, maxMs, riseDb, minDb } = this.opts;
    if (!this.active) {
      // Track the room's noise floor: drop quickly, rise slowly.
      this.floorDb += (levelDb - this.floorDb) * (levelDb < this.floorDb ? 0.3 : 0.01);
      const on = levelDb > Math.max(this.floorDb + riseDb, minDb);
      this.aboveMs = on ? this.aboveMs + dtMs : 0;
      if (this.aboveMs >= onsetMs) {
        this.active = true;
        this.activeMs = this.aboveMs;
        this.belowMs = 0;
        this.aboveMs = 0;
        return { type: "start" };
      }
      return null;
    }
    this.activeMs += dtMs;
    const stillOn = levelDb > Math.max(this.floorDb + riseDb / 2, minDb - 3);
    this.belowMs = stillOn ? 0 : this.belowMs + dtMs;
    if (this.belowMs >= hangMs || this.activeMs >= maxMs) {
      const speechMs = this.activeMs - this.belowMs;
      this.active = false;
      this.belowMs = 0;
      this.activeMs = 0;
      return { type: "end", speechMs };
    }
    return null;
  }

  reset(): void {
    this.active = false;
    this.aboveMs = 0;
    this.belowMs = 0;
    this.activeMs = 0;
  }
}
