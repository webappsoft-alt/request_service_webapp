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
