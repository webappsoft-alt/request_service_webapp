/**
 * Server-side, per-request trace of the chat agent, emitted as one JSON line
 * (`[luma-trace] {...}`) so production log tooling can aggregate it.
 *
 * Records which model answered, latency, the tool calls requested, the real
 * results of the previous round (SUCCESS / FAILED / SKIPPED), whether the
 * claim guard asked for a correction, and truncation. The user's text is
 * included only when LUMA_TRACE_TEXT=true, because it can contain personal
 * data. Disable entirely with LUMA_TRACE=off.
 */

export interface TurnTraceInput {
  requestedModel: string;
  servedModel: string;
  strictTools: boolean;
  latencyMs: number;
  round: number;
  toolCalls: Array<{ name: string; args?: unknown; parseError?: boolean }>;
  previousResults: string[];
  correctionRequested: boolean;
  finishReason?: string;
  usage?: { prompt_tokens?: number; completion_tokens?: number; prompt_tokens_details?: { cached_tokens?: number } };
  userText?: string;
  replyText?: string;
  status?: number;
}

export function summarizeResults(lines: string[]): { success: number; failed: number; skipped: number } {
  const out = { success: 0, failed: 0, skipped: 0 };
  for (const l of lines) {
    if (/^SUCCESS/.test(l)) out.success++;
    else if (/^FAILED|NOT EXECUTED/.test(l)) out.failed++;
    else if (/^SKIPPED/.test(l)) out.skipped++;
  }
  return out;
}

export function buildTurnTrace(input: TurnTraceInput, env: Record<string, string | undefined> = process.env) {
  const includeText = env.LUMA_TRACE_TEXT === "true";
  return {
    t: new Date().toISOString(),
    model: input.servedModel,
    fellBack: input.servedModel !== input.requestedModel,
    strict: input.strictTools,
    ms: input.latencyMs,
    round: input.round,
    status: input.status ?? 200,
    finish: input.finishReason,
    tokens: input.usage
      ? {
          in: input.usage.prompt_tokens,
          cached: input.usage.prompt_tokens_details?.cached_tokens ?? 0,
          out: input.usage.completion_tokens,
        }
      : undefined,
    tools: input.toolCalls.map((c) => (c.parseError ? `${c.name}!parse` : c.name)),
    prevResults: summarizeResults(input.previousResults),
    prevFailures: input.previousResults.filter((l) => /^FAILED/.test(l)).map((l) => l.slice(0, 200)),
    claimGuard: input.correctionRequested,
    ...(includeText
      ? {
          user: input.userText?.slice(0, 500),
          reply: input.replyText?.slice(0, 300),
          args: input.toolCalls.map((c) => c.args),
        }
      : {}),
  };
}

export function emitTurnTrace(input: TurnTraceInput, env: Record<string, string | undefined> = process.env): void {
  if (/^(off|false|0)$/i.test(env.LUMA_TRACE || "")) return;
  try {
    console.info(`[luma-trace] ${JSON.stringify(buildTurnTrace(input, env))}`);
  } catch {
    // Tracing must never break a request.
  }
}
