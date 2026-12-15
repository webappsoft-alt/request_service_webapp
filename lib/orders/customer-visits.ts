import { serviceCategories } from "@/lib/data/services";
import type { CustomerOrderListItem } from "@/lib/types/order-booking";

/**
 * Customer "visits" view of orders (Appointments, Service history, dashboard tracker).
 * Only reads fields the orders API already returns — no new data.
 */

const status = (order: CustomerOrderListItem) => String(order.status || "").toUpperCase();

/** Work finished (with or without the bill settled). */
const DONE = new Set(["WORK_COMPLETED", "INVOICED", "PAYMENT_PENDING", "PAID", "SETTLED"]);
/** The pro is on the way or at the home. */
const ACTIVE = new Set(["IN_TRANSIT", "ARRIVED", "IN_PROGRESS", "CHANGE_ORDER_PENDING"]);
/** Booked, not started. */
const BOOKED = new Set(["BOOKING_REQUESTED", "CONFIRMED"]);

export const isCompletedVisit = (order: CustomerOrderListItem) => DONE.has(status(order));
export const isActiveVisit = (order: CustomerOrderListItem) => ACTIVE.has(status(order));
export const isCancelledVisit = (order: CustomerOrderListItem) => status(order) === "CANCELLED";
/** Upcoming tab: booked or happening now. */
export const isUpcomingVisit = (order: CustomerOrderListItem) => ACTIVE.has(status(order)) || BOOKED.has(status(order));

export const visitStart = (order: CustomerOrderListItem) => {
  const time = order.booking?.startTime ? new Date(order.booking.startTime).getTime() : NaN;
  return Number.isFinite(time) ? time : null;
};

/** Date the work was done: completion, else the booked start, else when the order was made. */
export const visitDate = (order: CustomerOrderListItem) =>
  order.completedAt || order.booking?.startTime || order.createdAt || null;

/** Upcoming first by start time (unscheduled last); past newest first. */
export function sortUpcoming(list: CustomerOrderListItem[]) {
  return [...list].sort((a, b) => {
    const activeDiff = Number(isActiveVisit(b)) - Number(isActiveVisit(a));
    if (activeDiff) return activeDiff;
    return (visitStart(a) ?? Number.MAX_SAFE_INTEGER) - (visitStart(b) ?? Number.MAX_SAFE_INTEGER);
  });
}
export function sortNewest(list: CustomerOrderListItem[]) {
  const time = (order: CustomerOrderListItem) => {
    const value = visitDate(order);
    return value ? new Date(value).getTime() || 0 : 0;
  };
  return [...list].sort((a, b) => time(b) - time(a));
}

export const VISIT_STEPS = ["Booked", "Confirmed", "On the way", "Arrived & working", "Done"] as const;

/** Index of the current step in VISIT_STEPS (-1 when cancelled). */
export function visitStepIndex(order: CustomerOrderListItem) {
  const s = status(order);
  if (s === "CANCELLED") return -1;
  if (DONE.has(s)) return 4;
  if (s === "ARRIVED" || s === "IN_PROGRESS" || s === "CHANGE_ORDER_PENDING") return 3;
  if (s === "IN_TRANSIT") return 2;
  if (s === "CONFIRMED") return 1;
  return 0;
}

/** Category / service type used by the history filter ("Plumbing", "HVAC", …). */
export function visitCategory(order: CustomerOrderListItem) {
  return String(order.service?.category || "").trim() || (order.orderType === "pro_service" ? "Custom job" : "Service");
}

const slugify = (text: string) =>
  text
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

/** The fields "Book again" reads: works for list rows and the order detail. */
type BookAgainOrder = Pick<CustomerOrderListItem, "orderType" | "service" | "provider">;

/** Known marketplace category slug for an order's category name ("" when none matches). */
function categorySlug(order: BookAgainOrder) {
  const name = String(order.service?.category || "").trim().toLowerCase();
  if (!name) return "";
  const match = serviceCategories.find(
    (category) =>
      category.slug === slugify(name) || category.name.toLowerCase() === name || category.shortName.toLowerCase() === name,
  );
  return match?.slug || "";
}

/**
 * "Book again" target on existing flows: fixed services → that category's services page (the
 * booking dialog lives there); custom jobs → the quote request form (to the same pro when known).
 */
export function bookAgainHref(order: BookAgainOrder) {
  const category = categorySlug(order);
  if (order.orderType !== "pro_service") return category ? `/services/${category}` : "/services";
  const params = new URLSearchParams();
  if (category) params.set("service", category);
  if (order.provider?.slug) {
    params.set("provider", order.provider.slug);
    return `/request-service?${params.toString()}`;
  }
  const query = params.toString();
  return query ? `/get-a-quote?${query}` : "/get-a-quote";
}
