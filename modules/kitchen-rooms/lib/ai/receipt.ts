/**
 * Turns a verified tool result into a short line for the chat "changes" receipt.
 * Only real outcomes are listed; silent navigation tools are omitted unless
 * they failed, and internal ids / model-directed notes are stripped.
 */
export interface ReceiptItem {
  ok: boolean;
  text: string;
}

const SILENT_TOOLS = new Set(["show_catalog_shelf", "set_viewport_mode", "set_3d_camera", "navigate_studio_tab", "select_object", "validate_design", "undo_redo"]);

export function toReceiptItem(
  tool: string,
  r: { success: boolean; message?: string; skipped?: boolean; requiresConfirmation?: boolean },
): ReceiptItem | null {
  if (r.skipped) return null;
  if (r.requiresConfirmation) return null; // the on-screen confirmation is the feedback
  if (r.success && SILENT_TOOLS.has(tool)) return null;
  let text = String(r.message || "")
    .replace(/\s*\[(?:added|removed) ids:[^\]]*\]/gi, "")
    .replace(/\s*\[id:[^\]]*\]/gi, "")
    .replace(/^FAILED:\s*/i, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!text || text === "OK") {
    if (r.success) return null;
    text = "This step could not be completed.";
  }
  // First sentence only, capped for a compact receipt.
  const first = text.match(/^.*?[.!?](?=\s|$)/)?.[0] || text;
  const short = first.length > 110 ? `${first.slice(0, 107).trimEnd()}…` : first;
  return { ok: r.success, text: short };
}

const OPENERS = ["All set!", "Done and dusted!", "There you go!", "You got it!", "All done!"];
const CLOSERS = [
  "Anything else you'd like to change?",
  "What would you like to do next?",
  "Want to tweak anything else?",
  "How does that look?",
];

function lowerFirst(text: string): string {
  // Keep acronyms / proper names ("LED", "North") intact; only soften a leading verb.
  return /^[A-Z][a-z]/.test(text) ? text[0].toLowerCase() + text.slice(1) : text;
}

/**
 * A warm, spoken-style confirmation built ONLY from changes that really
 * succeeded, used when the model made the tool calls but wrote no text of its
 * own (so the user never hears a bare "Done."). Returns "" when nothing
 * visible changed.
 */
export function friendlyConfirmation(items: ReceiptItem[], seed: number = Date.now()): string {
  const done = items.filter((i) => i.ok).map((i) => i.text.replace(/[.!?…]+$/, "").trim()).filter(Boolean);
  if (done.length === 0) return "";
  const phrases = done.slice(0, 3).map((t) => {
    const s = lowerFirst(t);
    // "Added the hood" → "I added the hood"; anything else is used as-is.
    return /^[a-z]+ed\b/.test(s) ? `I ${s}` : s;
  });
  const extra = done.length > 3 ? ` and made ${done.length - 3} more change${done.length - 3 === 1 ? "" : "s"}` : "";
  // Only the first clause keeps "I": "I added the hood, placed the cabinets and moved the fridge".
  const parts = phrases.map((p, i) => (i === 0 ? p : p.replace(/^I /, "")));
  const body = parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
  const sentence = body.charAt(0).toUpperCase() + body.slice(1);
  const opener = OPENERS[Math.abs(seed) % OPENERS.length];
  const closer = CLOSERS[Math.abs(Math.floor(seed / 7)) % CLOSERS.length];
  return `${opener} ${sentence}${extra}. ${closer}`;
}
