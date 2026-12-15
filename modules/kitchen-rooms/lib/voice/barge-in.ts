/**
 * Barge-in policy: when may something the mic hears cut Luma off?
 *
 * VAD and noise reduction can distinguish speech from many non-speech sounds,
 * but cannot identify who is speaking. Other people's speech (a TV or someone
 * in the room) and quiet voices can still open turns. The old behaviour
 * ("any speech_started instantly cuts Luma and cancels her answer") let any
 * background voice interrupt her.
 *
 * Speech during Luma's turn lowers playback while its transcript is checked.
 * Only speech addressed to her cancels the answer; unrelated chatter and
 * transcription noise are dropped without leaving the voice session silent.
 */

import { isWhisperHallucination } from "@/modules/kitchen-rooms/lib/voice/transcript-normalizer";

/**
 * Server turn detection used while Luma is SILENT (fast, neural VAD).
 * Near-field noise reduction is used for close desktop/laptop microphones.
 * The client decides when to answer (create_response=false).
 *
 * While Luma is TALKING the client switches server turn detection OFF: over
 * WebRTC the server clears her audio on every VAD speech start even with
 * interrupt_response=false (verified live), so any voice or loud noise would
 * cut her off. A local detector + transcript check decides instead.
 */
export const SERVER_TURN_DETECTION = {
  // Semantic VAD ends the turn as soon as the user's sentence sounds finished
  // (typically a few hundred ms) instead of waiting out a fixed 1.5 s of
  // silence, yet still waits through a mid-sentence pause ("place a chimney
  // in the center... and fill the rest with upper cabinets").
  type: "semantic_vad",
  eagerness: "auto",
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

/** Playback volume while a possible interruption is checked. */
export const DUCK_VOLUME = 0.35;
/** If no transcript arrives within this long after the user stops, decide without it. */
export const TRANSCRIPT_WAIT_MS = 2500;
/** When Luma is idle, a turn at least this long (VAD audio, incl. padding) is answered at once. */

const CONTROL =
  /\b(stop|wait|hold on|hang on|pause|cancel|enough|quiet|shush|shut up|never ?mind|no|nope|not that|wrong|actually|sorry|excuse me|hey|hi|hello|luma|okay|ok|yes|yeah|yep|sure|thanks|thank you|go ahead|continue|repeat|again|what|why|how|which|where|can you|could you|would you|will you|please|i want|i'd like|i would like|i need|let's|let me|show me|tell me|do it|undo|redo)\b/i;

const CONVERSATIONAL_REPLY =
  /\b(?:i(?:'m| am)\s+(?:good|fine|well|okay|ok|doing well)|not bad|good and fine|my name is|nice to meet you)\b/i;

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
 * On pure noise the transcription model can return its own prompt ("Kitchen and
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
  // Letters of ANY script: Urdu, Hindi, Arabic or Chinese speech is real words.
  const alnum = clean.replace(/[^\p{L}\p{N}]/gu, "");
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
  return CONTROL.test(heard) || DESIGN.test(heard) || CONVERSATIONAL_REPLY.test(heard);
}

/**
 * Lightweight speech detector on the (echo-cancelled, noise-suppressed) mic
 * level, used only while Luma talks. It can be fooled by loud noise, so it
 * requires sustained audio above the adaptive noise floor before ducking.
 */
export class LocalSpeechDetector {
  private floorDb = -60;
  private active = false;
  private aboveMs = 0;
  private belowMs = 0;
  private activeMs = 0;

  constructor(
    private readonly opts = { onsetMs: 180, hangMs: 1200, maxMs: 12000, riseDb: 12, minDb: -55 },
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
