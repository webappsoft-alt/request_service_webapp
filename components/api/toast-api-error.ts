import { toast } from "sonner";
import { extractErrorMessage } from "./extractErrorMessage";

/**
 * One toast per server message. Failed requests already toast the server's message (apiFuntions
 * notifyRequestError). A form that shows the same error again through `toastApiError` reuses that
 * toast's id, so the person sees it once, e.g. "An employee with this name already exists in your
 * company." Previous: two identical toasts, or the server's toast plus "Request failed with status
 * code 409".
 */
export const apiErrorToastId = (message: string) => `api-error:${message}`;

export function toastApiError(error: unknown, fallback: string) {
  const extracted = error == null || error === "" ? "" : extractErrorMessage(error);
  const message =
    !extracted || extracted === "Something went wrong. Please try again." || /^Request failed with status code/.test(extracted)
      ? fallback
      : extracted;
  toast.error(message, { id: apiErrorToastId(message) });
}
