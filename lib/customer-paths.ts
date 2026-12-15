export const customerPaths = {
  dashboard: "/account/dashboard",
  orders: "/account/dashboard/orders",
  order: (id: string) => `/account/dashboard/orders/${id}`,
  requests: "/account/dashboard/requests",
  estimates: "/account/dashboard/estimates",
  estimateRequest: "/account/dashboard/estimates/request",
  estimateRequests: "/account/dashboard/requests",
  estimate: (token: string) => `/account/dashboard/estimates/${token}`,
  quoteRequest: (batchId: string) =>
    `/account/dashboard/estimates/requests/${batchId}`,
  invoices: "/account/dashboard/invoices",
  invoice: (id: string) => `/account/dashboard/invoices/${id}`,
  changeOrders: "/account/dashboard/change-orders",
  changeOrder: (jobId: string, orderId: string) =>
    `/account/dashboard/change-orders/${jobId}/${orderId}`,
  /** Visits built from orders: upcoming / in progress, and past. */
  appointments: "/account/dashboard/appointments",
  /** Completed work: photos, ratings, invoices, book again. */
  history: "/account/dashboard/history",
  /** Full details of one finished job (order detail page inside Service history). */
  historyJob: (id: string) => `/account/dashboard/history/${id}`,
  /** Balance, invoices and payments in one place. */
  billing: "/account/dashboard/billing",
  /** Phase 2: the customer's own home profile, equipment, people and reminders. */
  myHome: "/account/dashboard/my-home",
  /** Phase 2: memberships with pros and the referral link. */
  plans: "/account/dashboard/plans",
  payments: "/account/dashboard/payments",
  payment: (id: string) => `/account/dashboard/payments/${id}`,
  messages: "/account/dashboard/messages",
  /** Existing admin direct chat thread (Platform Support). */
  supportChat: "/account/dashboard/messages?direct=admin",
  support: "/account/dashboard/support",
  settings: "/account/dashboard/settings",
  site: "/",
} as const;

export function customerDashboard(path = "") {
  if (!path || path === "/") return customerPaths.dashboard;
  return `${customerPaths.dashboard}${path.startsWith("/") ? path : `/${path}`}`;
}
