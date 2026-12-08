/**
 * Structured dev-only tracing for Luma AI command execution.
 * Console-only in development. Noop in production unless NEXT_PUBLIC_DEBUG_AI=true.
 * Never logs API keys, raw audio, or personal data.
 */

export interface TraceEntry {
  timestamp: number;
  tool: string;
  rawArgs?: Record<string, unknown>;
  validatedArgs?: Record<string, unknown>;
  validationResult?: string;
  executionResult?: string;
  message?: string;
  errorInfo?: string;
  transcript?: string;
  normalizedTranscript?: string;
  intent?: string;
}

const isDebug =
  typeof process !== "undefined" &&
  (process.env.NODE_ENV === "development" ||
    process.env.NEXT_PUBLIC_DEBUG_AI === "true");

/** Format a trace entry as a compact log line. */
function formatTrace(entry: TraceEntry): string {
  const ts = new Date(entry.timestamp).toISOString().slice(11, 23); // HH:MM:SS.mmm
  const parts: string[] = [`[Luma ${ts}]`, `tool=${entry.tool}`];

  if (entry.transcript) parts.push(`transcript="${entry.transcript}"`);
  if (entry.normalizedTranscript && entry.normalizedTranscript !== entry.transcript) {
    parts.push(`normalized="${entry.normalizedTranscript}"`);
  }
  if (entry.intent && entry.intent !== entry.tool) parts.push(`intent=${entry.intent}`);
  if (entry.validationResult) parts.push(`validation=${entry.validationResult}`);
  if (entry.executionResult) parts.push(`exec=${entry.executionResult}`);
  if (entry.errorInfo) parts.push(`error=${entry.errorInfo}`);

  return parts.join(" | ");
}

/** Sanitize an args object before logging (remove anything that looks like a key). */
function sanitize(args?: Record<string, unknown>): Record<string, unknown> {
  if (!args) return {};
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(args)) {
    if (/key|secret|token|password|auth/i.test(k)) continue;
    out[k] = v;
  }
  return out;
}

export function traceCommand(entry: TraceEntry): void {
  if (!isDebug) return;

  const line = formatTrace(entry);
  const isError = (entry.executionResult ?? "").startsWith("error") || (entry.validationResult ?? "").startsWith("fail");

  if (isError) {
    console.warn(line, entry.rawArgs ? sanitize(entry.rawArgs) : "");
  } else if (entry.executionResult === "skipped_dedup") {
    console.debug(line);
  } else {
    console.log(line, entry.rawArgs ? sanitize(entry.rawArgs) : "");
  }
}

/** Log a voice session lifecycle event. */
export function traceSession(event: string, detail?: string): void {
  if (!isDebug) return;
  console.log(`[Luma Session] ${event}${detail ? ` — ${detail}` : ""}`);
}

/** Log a WebRTC connection state change. */
export function traceWebRTC(state: string, detail?: string): void {
  if (!isDebug) return;
  console.log(`[Luma WebRTC] ${state}${detail ? ` — ${detail}` : ""}`);
}

