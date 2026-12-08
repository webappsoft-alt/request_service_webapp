/**
 * Hallucinated-execution guard shared by the chat and voice agents.
 */

/**
 * True when an assistant reply states that a design change was completed
 * ("I've added...", "The room has been cleared", "is now sage green").
 * Used to catch replies that claim work no tool actually performed.
 */
export function claimsCompletedChange(reply: string): boolean {
  const t = reply.toLowerCase();
  if (!t.trim()) return false;
  // Questions / offers / explicit negations are not claims.
  if (/\b(?:couldn'?t|could not|can'?t|cannot|haven'?t|have not|didn'?t|did not|not (?:been )?(?:added|removed|cleared|changed|undone)|isn'?t possible|not possible|unable)\b/.test(t)) return false;
  return (
    /\b(?:i'?ve|i have|i just|i)\s+(?:now\s+)?(?:added|placed|removed|deleted|cleared|undid|undone|redid|redone|restored|changed|moved|resized|rotated|updated|applied|switched|zoomed|replaced|swapped)\b/.test(t) ||
    /\b(?:has|have)\s+(?:now\s+)?been\s+(?:successfully\s+)?(?:added|placed|removed|deleted|cleared|undone|redone|restored|changed|moved|resized|rotated|updated|applied|replaced|swapped)\b/.test(t) ||
    /\b(?:is|are)\s+now\s+(?:in|on|at|set|a|an|the|\w+(?:\s+\w+)?\s+(?:color|blue|green|white|black|gray|grey|navy|sage))\b/.test(t)
  );
}
