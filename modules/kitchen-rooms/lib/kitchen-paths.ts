/**
 * URL helpers for the Kitchen Rooms studio embedded in the website.
 *
 * - Pages live under `/kitchen-rooms` (see `app/kitchen-rooms`).
 * - The API lives in the backend under `${NEXT_PUBLIC_API_BASE_URL}/kitchen-rooms`
 *   (see backend `src/modules/kitchenRooms`).
 */

/** Base route of the Kitchen Rooms studio inside the website. */
export const KITCHEN_ROOMS_BASE_PATH = "/kitchen-rooms";

/**
 * Studio page path, e.g. `kitchenPath("/canvas/123")` -> `/kitchen-rooms/canvas/123`
 * and `kitchenPath("/")` -> `/kitchen-rooms`.
 */
export function kitchenPath(path: string = "/"): string {
  const value = String(path || "/");
  if (value === "/") return KITCHEN_ROOMS_BASE_PATH;
  // "/?tab=x" -> "/kitchen-rooms?tab=x"
  if (value.startsWith("/?") || value.startsWith("/#")) {
    return `${KITCHEN_ROOMS_BASE_PATH}${value.slice(1)}`;
  }
  return `${KITCHEN_ROOMS_BASE_PATH}${value.startsWith("/") ? value : `/${value}`}`;
}

/** True when `pathname` is inside the Kitchen Rooms studio. */
export function isKitchenRoomsPath(pathname: string | null | undefined): boolean {
  const value = String(pathname || "");
  return value === KITCHEN_ROOMS_BASE_PATH || value.startsWith(`${KITCHEN_ROOMS_BASE_PATH}/`);
}

const API_BASE_URL = String(process.env.NEXT_PUBLIC_API_BASE_URL || "")
  .trim()
  .replace(/\/+$/, "");

/**
 * Backend API URL for a Kitchen Rooms endpoint, e.g.
 * `kitchenApiUrl("/projects")` -> `${NEXT_PUBLIC_API_BASE_URL}/kitchen-rooms/projects`.
 */
export function kitchenApiUrl(path: string): string {
  const value = String(path || "");
  const suffix = value.startsWith("/") ? value : `/${value}`;
  return `${API_BASE_URL || "/api"}/kitchen-rooms${suffix}`;
}
