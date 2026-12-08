/**
 * Model selection and request shaping for the chat assistant.
 *
 * - The model is configurable (OPENAI_ASSISTANT_MODEL) instead of hardcoded.
 * - The fallback model is only used when the primary is unavailable
 *   (rate limit, server error, unknown model), never on a client error such as
 *   an oversized or malformed request: retrying those on a weaker model hides
 *   the bug and silently degrades tool accuracy.
 * - Tool turns run with temperature 0 and a fixed seed so the same request
 *   produces the same tool calls as often as the provider allows.
 */

export const DEFAULT_ASSISTANT_MODEL = "gpt-5.5";
export const DEFAULT_ASSISTANT_FALLBACK_MODEL = "gpt-5.4";
export const ASSISTANT_SEED = 20260;

type ReasoningEffort = "none" | "minimal" | "low" | "medium" | "high";
const REASONING_EFFORTS: ReadonlySet<string> = new Set(["none", "minimal", "low", "medium", "high"]);

export interface AssistantModelConfig {
  model: string;
  fallbackModel: string | null;
  reasoningEffort: ReasoningEffort;
  strictTools: boolean;
}

/** Reasoning-family models (gpt-5*, o-series) take max_completion_tokens and reasoning_effort. */
export function isReasoningModel(model: string): boolean {
  return /^(gpt-5|o\d)/i.test(model);
}

function envFlag(value: string | undefined, fallback: boolean): boolean {
  if (value == null || value === "") return fallback;
  return !/^(0|false|off|no)$/i.test(value.trim());
}

/**
 * Resolve the model config from the environment. In non-production builds,
 * evaluation overrides (from request headers) take precedence so the eval
 * harness can compare models without restarting the server.
 */
export function resolveAssistantModelConfig(
  env: Record<string, string | undefined> = process.env,
  overrides: { model?: string | null; strict?: string | null; reasoning?: string | null } = {},
): AssistantModelConfig {
  const allowOverrides = env.NODE_ENV !== "production";
  const model =
    (allowOverrides && overrides.model?.trim()) || env.OPENAI_ASSISTANT_MODEL?.trim() || DEFAULT_ASSISTANT_MODEL;
  const fallbackRaw = env.OPENAI_ASSISTANT_FALLBACK_MODEL?.trim();
  const fallbackModel =
    fallbackRaw === "none" ? null : fallbackRaw || (model === DEFAULT_ASSISTANT_MODEL ? DEFAULT_ASSISTANT_FALLBACK_MODEL : null);
  const effortRaw = ((allowOverrides && overrides.reasoning) || env.OPENAI_ASSISTANT_REASONING_EFFORT || "none")
    .trim()
    .toLowerCase();
  const reasoningEffort = (REASONING_EFFORTS.has(effortRaw) ? effortRaw : "none") as ReasoningEffort;
  // Strict schemas measured no accuracy gain with gpt-5.5 on the eval suite
  // (59/59 both ways) and cost ~0.7 s median latency, so they are opt-in.
  const strictTools = envFlag((allowOverrides && overrides.strict) || env.OPENAI_ASSISTANT_STRICT_TOOLS, false);
  return { model, fallbackModel: fallbackModel === model ? null : fallbackModel, reasoningEffort, strictTools };
}

/** Build the Chat Completions body with the parameters each model family accepts. */
export function buildAssistantRequestBody(
  model: string,
  cfg: Pick<AssistantModelConfig, "reasoningEffort">,
  input: { messages: unknown[]; tools: unknown[]; maxTokens: number },
): Record<string, unknown> {
  const body: Record<string, unknown> = {
    model,
    messages: input.messages,
    tools: input.tools,
    tool_choice: "auto",
    parallel_tool_calls: true,
    seed: ASSISTANT_SEED,
  };
  if (isReasoningModel(model)) {
    body.reasoning_effort = cfg.reasoningEffort;
    // Reasoning tokens count against this budget, so leave headroom when the
    // model is allowed to think. Sampling controls are only accepted with no
    // reasoning.
    body.max_completion_tokens = cfg.reasoningEffort === "none" ? input.maxTokens : input.maxTokens + 4000;
    if (cfg.reasoningEffort === "none") body.temperature = 0;
  } else {
    body.max_tokens = input.maxTokens;
    body.temperature = 0;
  }
  return body;
}

/** Only availability failures justify switching models. */
export function shouldFallBack(status: number): boolean {
  return status === 404 || status === 408 || status === 429 || status >= 500;
}
