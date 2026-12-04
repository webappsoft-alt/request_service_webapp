/**
 * Browser-console logging that can't leak (Step D audit, 2026-12-03). Logging a raw API error prints its
 * request config — including the `Authorization: Bearer …` header — plus request / response bodies
 * (chat messages, emails, addresses) to DevTools. These helpers keep only a short reason:
 * HTTP status, error code and message.
 */
export function describeError(err: unknown): string {
  if (err == null) return "unknown error";
  if (typeof err === "string") return err.slice(0, 200);
  const e = err as {
    response?: { status?: unknown; data?: { message?: unknown } };
    status?: unknown;
    code?: unknown;
    message?: unknown;
  };
  const status = typeof e.response?.status === "number" ? e.response.status : typeof e.status === "number" ? e.status : null;
  const message =
    typeof e.response?.data?.message === "string"
      ? e.response.data.message
      : typeof e.message === "string"
        ? e.message
        : "unexpected error";
  return [status ? `HTTP ${status}` : "", typeof e.code === "string" ? e.code : "", message.slice(0, 200)]
    .filter(Boolean)
    .join(" · ");
}

/** console.error with the label and a safe one-line reason (never the error object itself). */
export function logError(label: string, err?: unknown): void {
  console.error(err === undefined ? label : `${label} ${describeError(err)}`);
}
