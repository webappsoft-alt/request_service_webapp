/** Centralized API route map — paths relative to NEXT_PUBLIC_API_BASE_URL (/api). */

export const authApi = {
  login: "auth/login",
  /** POST { idToken, expectedRole: "customer" | "pro" } — Google sign-in, existing accounts only. */
  googleSocialLogin: "auth/social/google",
  /** Server sign-out: revokes this session's tokens and closes its live sockets. Body: `{ refreshToken }` */
  logout: "auth/logout",
  customerRegister: "auth/customer/register",
  providerRegister: "auth/provider/register",
  /** Signup step 0 — is the email free? Sends nothing. */
  checkEmail: "auth/check-email",
  /** POST { code, email?, phone? } — is this referral code usable? Saves nothing. */
  checkReferral: "auth/check-referral",
  /** Signup step 1 — texts a 6-digit code. Body: `{ email, phone }` */
  sendOtp: "auth/send-otp",
  /** Same body and limits as sendOtp (60s cooldown, 4 per hour per number) */
  resendOtp: "auth/resend-otp",
  /** Signup step 2 — body: `{ email, phone, code }`; returns `verificationToken` for register */
  verifyOtp: "auth/verify-otp",
  /** Marketplace quote phone verification step 1 */
  sendPhoneOtp: "auth/send-phone-otp",
  /** Marketplace quote phone verification step 2 */
  verifyPhoneOtp: "auth/verify-phone-otp",
  /** Password recovery step 1 — texts a code to the account's phone. Body: `{ email }` */
  forgotPassword: "auth/forgot-password-otp",
  /** Password recovery step 2 — body: `{ email, code }` */
  verifyForgotOtp: "auth/verify-forgot-otp",
  /** Password recovery step 3 — PUT with Bearer reset token + `{ newPassword }` */
  updatePasswordReset: "auth/update-password",
  refreshToken: "auth/refresh-token",
} as const;

/** Read-only customer "My home" info for the Pro / assigned crew on an order or job. */
export const homeInfoApi = {
  order: (id: string) => `home-info/order/${id}`,
  job: (id: string) => `home-info/job/${id}`,
} as const;

export const userApi = {
  me: "user/me",
  profile: "user/profile",
  updatePassword: "user/update-password",
  /** GET customer quote/lead batches with professional seen tracking */
  quoteRequests: "user/quote-requests",
  /** GET customer estimates across CRM providers */
  estimates: "user/estimates",
  /** GET one customer estimate by CRM id */
  estimate: (id: string) => `user/estimates/${id}`,
  estimateApprove: (id: string) => `user/estimates/${id}/approve`,
  estimateReject: (id: string) => `user/estimates/${id}/reject`,
  estimateRequestChanges: (id: string) =>
    `user/estimates/${id}/request-changes`,
  /** GET customer invoices sent by providers */
  invoices: "user/invoices",
  /** GET one customer invoice by id */
  invoice: (id: string) => `user/invoices/${id}`,
  /** GET customer payments recorded by providers */
  payments: "user/payments",
  /** GET one customer payment by id */
  payment: (id: string) => `user/payments/${id}`,
  /** POST customer payment for an invoice */
  recordInvoicePayment: (id: string) => `user/invoices/${id}/payments`,
  /** GET CRM job change orders for this customer */
  changeOrders: "user/change-orders",
  /** GET one CRM job change order */
  changeOrder: (jobId: string, orderId: string) =>
    `user/change-orders/${jobId}/${orderId}`,
  /** POST approve/reject CRM job change order */
  changeOrderRespond: (jobId: string, orderId: string) =>
    `user/change-orders/${jobId}/${orderId}/respond`,
  /** Customer portal Phase 2: My home (GET / PUT sections). */
  home: "user/home",
  /** PATCH { hidden }: a warranty or reminder a Pro added. */
  homeEntry: (id: string) => `user/home/entries/${id}`,
  /** GET list / POST save an uploaded file; DELETE one. */
  documents: "user/documents",
  document: (id: string) => `user/documents/${id}`,
  /** GET / PUT contact, visit, billing and notification preferences. */
  preferences: "user/preferences",
  /** GET equipment categories and items for the My home pickers (any signed-in user). */
  equipmentCatalog: "equipment-catalog",
  /** GET the customer's recent sign-ins. */
  signInActivity: "user/security/activity",
  /** POST { lat?, lng? } — this sign-in is in use, and where it is. */
  loginSession: "user/security/session",
  /** GET all of the customer's data as JSON. */
  exportData: "user/export",
  /** GET memberships (set by pros) + referral code and count. */
  rewards: "user/rewards",
  /** GET ?q=&limit= — header search: the customer's requests, estimates, orders, invoices, payments. */
  search: "user/search",
  /** POST { confirm: "CLOSE", password, reason } — close the account. */
  closeAccount: "user/close-account",
} as const;

/** Customer bookings & orders (Bearer JWT, role: customer). */
export const bookingsApi = {
  /** GET slot availability — query: serviceId, date (YYYY-MM-DD), timezone? */
  availability: "bookings/availability",
} as const;

export const ordersApi = {
  /** GET customer order history */
  list: "orders",
  /** POST instant checkout & slot lock */
  checkout: "orders/checkout",
  /** GET/PUT one order by id */
  byId: (id: string) => `orders/${id}`,
  changeOrder: (id: string) => `orders/${id}/change-order`,
  signOff: (id: string) => `orders/${id}/sign-off`,
  cancel: (id: string) => `orders/${id}/cancel`,
  dispute: (id: string) => `orders/${id}/dispute`,
} as const;

export const providerApi = {
  /** GET/PUT provider business profile */
  profile: "provider/profile",
  /** PUT `{ workingHours: [...] }` */
  officeHours: "provider/settings/office-hours",
  /** GET / PATCH Daily alerts settings + today's preview (daily alerts engine). */
  dailyAlerts: "provider/daily-alerts",
  /** POST `{ phone }` — text a code to the number to verify / switch to */
  phoneSendOtp: "provider/phone/send-otp",
  /** POST `{ phone, code }` — verify and save it as the account's phone */
  phoneVerify: "provider/phone/verify",
  /** GET list / POST create provider operational service areas */
  serviceAreas: "provider/service-areas",
  /** GET/PUT/DELETE one service area by id */
  serviceArea: (id: string) => `provider/service-areas/${id}`,
  /** GET list / POST create fixed-scope service packages */
  fixedServices: "provider/fixed-services",
  /** GET/PUT/DELETE one fixed service by id */
  fixedService: (id: string) => `provider/fixed-services/${id}`,
  /** GET list / POST create portfolio showcase projects */
  portfolio: "provider/portfolio",
  /** GET/PUT/DELETE one portfolio project by id */
  portfolioItem: (id: string) => `provider/portfolio/${id}`,
  /** PUT toggle featured flag (no body) */
  portfolioFeature: (id: string) => `provider/portfolio/${id}/feature`,
} as const;

export const providerOrdersApi = {
  /** GET list of provider assigned operational work orders */
  list: "provider/orders",
  /** GET one operational order details by id */
  byId: (id: string) => `provider/orders/${id}`,
  /** PUT accept booking request */
  accept: (id: string) => `provider/orders/${id}/accept`,
  /** PUT reject booking request */
  reject: (id: string) => `provider/orders/${id}/reject`,
  /** PUT depart / start transit */
  transit: (id: string) => `provider/orders/${id}/transit`,
  /** PUT arrive on site with geofence verification */
  arrive: (id: string) => `provider/orders/${id}/arrive`,
  /** PUT start physical work */
  startWork: (id: string) => `provider/orders/${id}/start-work`,
  /** POST propose in-app change order */
  changeOrder: (id: string) => `provider/orders/${id}/change-order`,
  /** PUT submit work completion with evidence */
  complete: (id: string) => `provider/orders/${id}/complete`,
  /** PUT provider emergency cancellation */
  cancel: (id: string) => `provider/orders/${id}/cancel`,
  /** PUT decline the customer's cancellation request (approve = cancel above) */
  declineCancellation: (id: string) => `provider/orders/${id}/cancellation-request/decline`,
  /** GET crew (employees + contractors) on the order */
  crew: (id: string) => `provider/orders/${id}/crew`,
  /** PUT { employeeIds } — assign / remove employees */
  crewEmployees: (id: string) => `provider/orders/${id}/crew/employees`,
  /** DELETE one employee (blocked once they started work) */
  crewEmployee: (id: string, employeeId: string) => `provider/orders/${id}/crew/employees/${employeeId}`,
  /** POST assign / update one contractor */
  crewContractors: (id: string) => `provider/orders/${id}/crew/contractors`,
  /** DELETE one contractor (blocked once they started work) */
  crewContractor: (id: string, contractorId: string) => `provider/orders/${id}/crew/contractors/${contractorId}`,
  /** Pro reviews the crew's "Mark complete" (approve → customer; reject → re-work). */
  completionApprove: (id: string) => `provider/orders/${id}/completion/approve`,
  completionReject: (id: string) => `provider/orders/${id}/completion/reject`,
  /** Crew scope request (job-style) → the Pro approves it with lines (crew accepts) or declines it. */
  scopeRequestApprove: (id: string, changeOrderId: string) => `provider/orders/${id}/change-orders/${changeOrderId}/approve`,
  /** Pro → customer change order (separate from crew requests). */
  customerChangeOrder: (id: string) => `provider/orders/${id}/change-order`,
  scopeRequestDecline: (id: string, changeOrderId: string) => `provider/orders/${id}/change-orders/${changeOrderId}/decline`,
  /** Completed order → draft invoice (like a job's Convert to invoice). */
  convertToInvoice: (id: string) => `provider/orders/${id}/convert-to-invoice`,
};

/**
 * Fixed service orders for assigned crew — technician portal (`technician/orders`) and contractor
 * portal (`contractor/orders`). Same lifecycle endpoints as providerOrdersApi (no accept / reject /
 * cancel), plus on-site check-in / check-out.
 */
export function crewOrdersApi(portal: "technician" | "contractor") {
  const base = `${portal}/orders`;
  return {
    ...providerOrdersApi,
    list: base,
    count: `${base}/count`,
    byId: (id: string) => `${base}/${id}`,
    transit: (id: string) => `${base}/${id}/transit`,
    arrive: (id: string) => `${base}/${id}/arrive`,
    startWork: (id: string) => `${base}/${id}/start-work`,
    changeOrder: (id: string) => `${base}/${id}/change-order`,
    /** Request scope change like a job: reason + description, no price. */
    scopeRequest: (id: string) => `${base}/${id}/scope-request`,
    /** Accept the scope the office added for my request. */
    scopeAccept: (id: string, changeOrderId: string) => `${base}/${id}/change-orders/${changeOrderId}/accept`,
    complete: (id: string) => `${base}/${id}/complete`,
    checkIn: (id: string) => `${base}/${id}/check-in`,
    checkOut: (id: string) => `${base}/${id}/check-out`,
  };
}

/** Provider CRM / FSM endpoints (Bearer JWT, role: provider). */
export const providerCrmApi = {
  /** Warranties / reminders for the customer's My home: GET ?jobId= | ?orderId= | ?invoiceId=, POST; PATCH / DELETE one. */
  homeEntries: "provider/home-entries",
  laborWarrantyDecision: "provider/home-entries/labor-decision",
  homeEntry: (id: string) => `provider/home-entries/${id}`,
  customers: "provider/customers",
  customer: (id: string) => `provider/customers/${id}`,
  customerTimeline: (id: string) => `provider/customers/${id}/timeline`,
  team: "provider/team",
  teamMember: (id: string) => `provider/team/${id}`,
  teamMemberAttachments: (id: string) => `provider/team/${id}/attachments`,
  teamMemberAttachment: (id: string, attachmentId: string) =>
    `provider/team/${id}/attachments/${attachmentId}`,
  /** GET technician time entries — query: employeeId | jobId | estimateId, from, to, tz */
  timeEntries: "provider/time-entries",
  /** Pro portal header search: every module in one call. */
  globalSearch: "provider/search",
  trackingLive: "provider/tracking/live",
  trackingHistory: "provider/tracking/history",
  /** Employees + contractors for pickers (server search, paged). */
  trackingWorkers: "provider/tracking/workers",
  /** Timesheets page bundle: sessions + pay ledger + contractor hours + team, one call. */
  timesheet: "provider/time-entries/timesheet",
  /** POST stop a technician's running timer */
  timeEntryClockOut: (id: string) => `provider/time-entries/${id}/clock-out`,
  /** GET earned/paid/remaining ledger; POST record a technician payout (separate from customer payments) */
  technicianPayments: "provider/technician-payments",
  contractors: "provider/contractors",
  contractor: (id: string) => `provider/contractors/${id}`,
  contractorAttachments: (id: string) => `provider/contractors/${id}/attachments`,
  /** PUT { enabled, password } — enable / reset / revoke the contractor portal sign-in */
  contractorPortalAccess: (id: string) => `provider/contractors/${id}/portal-access`,
  /** Contractor submissions (completion proof, change order requests) awaiting review */
  contractorRequests: "provider/contractor-requests",
  /** PUT — technicians + contractors (scope / pay terms) on a job, synced to the schedule */
  /** POST assign / update one contractor on a job; DELETE …/:contractorId removes them. */
  jobContractors: (id: string) => `provider/jobs/${id}/contractors`,
  jobContractor: (id: string, contractorId: string) => `provider/jobs/${id}/contractors/${contractorId}`,
  /** Crew clocked in on the job now (locks Assign / Change / Remove until they check out). */
  jobCrewStatus: (id: string) => `provider/jobs/${id}/crew-status`,
  /** Contractor payouts: GET ?contractorId (history), POST (pay approved work) */
  contractorPayments: "provider/contractor-payments",
  contractorPaymentLedger: "provider/contractor-payments/ledger",
  contractorPaymentsForJob: (jobId: string) => `provider/contractor-payments/job/${jobId}`,
  contractorRequest: (id: string) => `provider/contractor-requests/${id}`,
  contractorRequestApprove: (id: string) => `provider/contractor-requests/${id}/approve`,
  contractorRequestReject: (id: string) => `provider/contractor-requests/${id}/reject`,
  contractorAttachment: (id: string, attachmentId: string) =>
    `provider/contractors/${id}/attachments/${attachmentId}`,
  vendors: "provider/vendors",
  vendor: (id: string) => `provider/vendors/${id}`,
  vendorInventory: (id: string) => `provider/vendors/${id}/inventory`,
  vendorInventoryItem: (id: string, skuId: string) =>
    `provider/vendors/${id}/inventory/${skuId}`,
  vendorInventoryReceive: (id: string, skuId: string) =>
    `provider/vendors/${id}/inventory/${skuId}/receive`,
  vendorOrders: (id: string) => `provider/vendors/${id}/orders`,
  vendorOrder: (id: string, orderId: string) => `provider/vendors/${id}/orders/${orderId}`,
  vendorJobs: (id: string) => `provider/vendors/${id}/jobs`,
  // Vendor purchase orders (own collection) + Money → Expenses.
  purchaseOrders: "provider/purchase-orders",
  purchaseOrder: (id: string) => `provider/purchase-orders/${id}`,
  purchaseOrderAction: (id: string, action: "send" | "email" | "receive" | "payments" | "cancel") =>
    `provider/purchase-orders/${id}/${action}`,
  purchaseOrderSourceMaterials: "provider/purchase-orders/source-materials",
  purchaseOrdersFromSource: "provider/purchase-orders/from-source",
  jobCosting: (jobId: string) => `provider/purchase-orders/job-costing/${jobId}`,
  vendorLedger: (vendorId: string) => `provider/purchase-orders/vendor-ledger/${vendorId}`,
  expenses: "provider/expenses",
  expense: (id: string) => `provider/expenses/${id}`,
  expenseAnalytics: "provider/expenses/analytics",
  vendorAttachments: (id: string) => `provider/vendors/${id}/attachments`,
  vendorAttachment: (id: string, attachmentId: string) =>
    `provider/vendors/${id}/attachments/${attachmentId}`,
  requests: "provider/requests",
  requestsSummary: "provider/requests/summary",
  request: (id: string) => `provider/requests/${id}`,
  requestStatus: (id: string) => `provider/requests/${id}/status`,
  requestConvertToEstimate: (id: string) =>
    `provider/requests/${id}/convert-to-estimate`,
  estimates: "provider/estimates",
  estimate: (id: string) => `provider/estimates/${id}`,
  /** PUT — project stages (durations, progress); POST …/schedule puts each stage on the calendar */
  estimateStages: (id: string) => `provider/estimates/${id}/stages`,
  estimateStagesSchedule: (id: string) => `provider/estimates/${id}/stages/schedule`,
  estimateActivities: (id: string) => `provider/estimates/${id}/activities`,
  estimateActivity: (id: string, activityId: string) => `provider/estimates/${id}/activities/${activityId}`,
  estimateShare: (id: string) => `provider/estimates/${id}/share`,
  estimateConvertToJob: (id: string) => `provider/estimates/${id}/convert-to-job`,
  estimateConvertToInvoice: (id: string) =>
    `provider/estimates/${id}/convert-to-invoice`,
  /** Ready-made estimate templates (platform defaults + provider custom). */
  estimateTemplates: "provider/estimate-templates",
  estimateTemplateCatalog: "provider/estimate-templates/catalog",
  estimateTemplateResolve: "provider/estimate-templates/resolve",
  estimateTemplateCustom: "provider/estimate-templates/custom",
  estimateTemplateCustomById: (id: string) => `provider/estimate-templates/custom/${id}`,
  /** Home Depot material costs (cache-first SerpApi lookup) for estimate material lines. */
  materialPricingLookup: "provider/material-pricing/lookup",
  materialPricingLookupLines: "provider/material-pricing/lookup-lines",
  materialPricingSuggest: "provider/material-pricing/suggest",
  /** Isolated estimate-v2 (Opportunity / Site Assessment). Removable with New estimate UI. */
  estimateV2Opportunities: "provider/estimate-v2/opportunities",
  estimateV2Opportunity: (id: string) => `provider/estimate-v2/opportunities/${id}`,
  estimateV2OpportunityCrew: (id: string) => `provider/estimate-v2/opportunities/${id}/crew`,
  /** 200 with { opportunityId: null } for a classic estimate (no 404). */
  estimateV2OpportunityLookup: (estimateId: string) =>
    `provider/estimate-v2/opportunities/lookup-estimate/${estimateId}`,
  estimateV2OpportunityByEstimate: (estimateId: string) =>
    `provider/estimate-v2/opportunities/by-estimate/${estimateId}`,
  estimateV2OpportunityAssessments: (id: string) =>
    `provider/estimate-v2/opportunities/${id}/site-assessments`,
  estimateV2OpportunityEstimates: (id: string) =>
    `provider/estimate-v2/opportunities/${id}/estimates`,
  estimateV2ResolveAcceptance: (id: string) =>
    `provider/estimate-v2/opportunities/${id}/resolve-acceptance`,
  estimateV2Assessment: (id: string) => `provider/estimate-v2/site-assessments/${id}`,
  jobs: "provider/jobs",
  job: (id: string) => `provider/jobs/${id}`,
  jobStatus: (id: string) => `provider/jobs/${id}/status`,
  jobConvertToInvoice: (id: string) => `provider/jobs/${id}/convert-to-invoice`,
  jobChangeOrders: (id: string) => `provider/jobs/${id}/change-orders`,
  jobChangeOrder: (id: string, orderId: string) =>
    `provider/jobs/${id}/change-orders/${orderId}`,
  jobChangeOrderSend: (id: string, orderId: string) =>
    `provider/jobs/${id}/change-orders/${orderId}/send`,
  jobChangeOrderInvoice: (id: string, orderId: string) =>
    `provider/jobs/${id}/change-orders/${orderId}/invoice`,
  jobActivities: (id: string) => `provider/jobs/${id}/activities`,
  jobActivity: (id: string, activityId: string) =>
    `provider/jobs/${id}/activities/${activityId}`,
  tasks: "provider/tasks",
  task: (id: string) => `provider/tasks/${id}`,
  taskStatus: (id: string) => `provider/tasks/${id}/status`,
  schedule: "provider/schedule",
  /** GET — the whole Schedule page (rows, record cards, team, contractors) in one response */
  scheduleCalendar: "provider/schedule/calendar",
  scheduleAssign: "provider/schedule/assign",
  scheduleItem: (id: string) => `provider/schedule/${id}`,
  reminders: "provider/reminders",
  reminder: (id: string) => `provider/reminders/${id}`,
  reminderStatus: (id: string) => `provider/reminders/${id}/status`,
  invoices: "provider/invoices",
  invoice: (id: string) => `provider/invoices/${id}`,
  invoiceSend: (id: string) => `provider/invoices/${id}/send`,
  invoicePayments: (id: string) => `provider/invoices/${id}/payments`,
  payments: "provider/payments",
  payment: (id: string) => `provider/payments/${id}`,
  /** PATCH { decision: "confirm" | "reject" } — Pro review of a customer-entered payment */
  paymentReview: (id: string) => `provider/payments/${id}/review`,
  chats: "provider/chats",
  chat: (id: string) => `provider/chats/${id}`,
  chatMessages: (id: string) => `provider/chats/${id}/messages`,
  chatRead: (id: string) => `provider/chats/${id}/read`,
  inboxSummary: "provider/chats/inbox-summary",
  inboxSummaryAck: "provider/chats/inbox-summary/ack",
  /** GET list / POST create universal CRM notes */
  notes: "provider/notes",
  /** GET/PUT/DELETE one note by id */
  note: (id: string) => `provider/notes/${id}`,
  /** GET aggregated business reports dashboard */
  reports: "provider/reports",
  /** GET read-only wallet balance: collected − technician / contractor payouts − expenses */
  wallet: "provider/wallet",
  /** GET Premium Business Profile status (price, expiry, wallet balance, recent charges) */
  premium: "provider/premium",
  /** POST upgrade to Premium — paid from the wallet ({ expectedPrice }) */
  premiumSubscribe: "provider/premium/subscribe",
  /** POST cancel Premium (auto-renew off; stays until the period ends) */
  premiumCancel: "provider/premium/cancel",
  /** POST turn Premium auto-renew back on */
  premiumResume: "provider/premium/resume",
  /** GET Main / Sales / Service dashboard aggregates */
  dashboard: "provider/dashboard",
  /** POST mark Daily alerts (action center) items seen — { items: [{id,status}] } | { records: [{kind,id}] } */
  dashboardActionsSeen: "provider/dashboard/actions/seen",
  /** GET pipeline board (leads → estimates → booked → in-progress → invoices) */
  pipeline: "provider/pipeline",
  /** GET next cards of one pipeline column ("See more") — query: loaded, limit */
  pipelineColumn: (columnId: string) => `provider/pipeline/columns/${columnId}`,
  /** PATCH — move a card to another pipeline stage */
  pipelineCard: (kind: string, id: string) => `provider/pipeline/cards/${kind}/${id}`,
  /** GET sales tax percent for a U.S. state — query: `state` */
  taxRate: "provider/tax-rate",
} as const;

/** Public catalog endpoints (no provider auth required for reads). */
export const publicApi = {
  /** GET active categories; use `only_parent` / `parent_category_id` */
  categories: "public/categories",
  /** Every US city / town (50 states + DC) and its suburbs + ZIP areas. */
  usCities: "public/us-cities",
  usCityAreas: "public/us-cities/areas",
  /** GET /locations directory: active states (A–Z) with their active cities (Admin → Locations). */
  locations: "public/locations",
  /** GET active Pro membership plans (managed in admin → Subscription Plans) */
  subscriptionPlans: "public/subscription-plans",
  /** GET public professionals directory (Find a Professional) */
  professionals: "public/professionals",
  /** GET one public professional by slug */
  professional: (slug: string) => `public/professionals/${slug}`,
  /** GET related professionals for a pro or fixed service */
  professionalsRelated: "public/professionals/related",
  /** GET visible customer reviews for a professional (page, limit, rating, sort, search) */
  professionalReviews: (idOrSlug: string) =>
    `public/professionals/${idOrSlug}/reviews`,
  /** GET public portfolio showcase for a professional by id or slug */
  professionalPortfolio: (idOrSlug: string) =>
    `public/professionals/${idOrSlug}/portfolio`,
  /** GET public fixed-services search (customer directory) */
  fixedServices: "public/fixed-services",
  /** GET related fixed services for a pro or fixed service */
  fixedServicesRelated: "public/fixed-services/related",
  /** GET one public fixed service by id or slug */
  fixedService: (idOrSlug: string) => `public/fixed-services/${idOrSlug}`,
  /** GET one public portfolio project by id or slug */
  portfolio: (idOrSlug: string) => `public/portfolio/${idOrSlug}`,
  /** POST contact inquiry */
  contactUs: "public/contact-us",
  /** POST track public browsing interactions / leads */
  leadsTrack: "public/leads/track",
  /** POST submit structured quote questionnaire */
  quotes: "public/quotes",
  /** GET public estimate by share token */
  estimate: (token: string) => `public/estimates/${token}`,
  /** POST customer digital approval */
  estimateApprove: (token: string) => `public/estimates/${token}/approve`,
  /** POST customer decline */
  estimateReject: (token: string) => `public/estimates/${token}/reject`,
  /** POST customer request changes (same estimate lifecycle) */
  estimateRequestChanges: (token: string) =>
    `public/estimates/${token}/request-changes`,
  /** GET public blogs — query: page, limit, search, category */
  blogs: "public/blogs",
  /** GET one public blog by slug */
  blog: (slug: string) => `public/blogs/${slug}`,
  /** POST comment to a public blog by slug */
  blogComments: (slug: string) => `public/blogs/${slug}/comments`,
  /** GET active FAQs — query: audience (`customer` | `provider`), optional domain */
  faqs: "public/faqs",
  /** GET public CMS section — e.g. `general` for contact / hours */
  cmsSection: (section: string) => `public/cms/${section}`,
  /** GET sales tax percent for a U.S. state — query: `state` */
  taxRate: "public/tax-rate",
  /** GET open (unclaimed) scraped businesses — query: page, limit, search, city, category */
  claimBusinesses: "public/claim-businesses",
  /** GET one scraped business by SEO slug (with actionState) */
  claimBusiness: (slug: string) => `public/claim-businesses/${slug}`,
  /** POST { fullName, email, phone, notes? } — claim request (Admin reviews) */
  claimBusinessSubmit: (slug: string) => `public/claim-businesses/${slug}/claim`,
  /** POST — approved claim: text a code to the claim phone + email a code to the claim email */
  claimBusinessSendCodes: (slug: string) => `public/claim-businesses/${slug}/setup/send-codes`,
  /** POST { phoneCode, emailCode, password } — sets the password, creates the Pro account */
  claimBusinessComplete: (slug: string) => `public/claim-businesses/${slug}/setup/complete`,
} as const;

export const publicQuoteApi = {
  quotes: "public/quotes",
  requests: "public/quote-requests",
} as const;

export const chatApi = {
  publicThreads: "public/chats",
  publicThread: (id: string) => `public/chats/${id}`,
  publicMessages: (id: string) => `public/chats/${id}/messages`,
  publicRead: (id: string) => `public/chats/${id}/read`,
  providerThreads: providerCrmApi.chats,
  providerThread: providerCrmApi.chat,
  providerMessages: providerCrmApi.chatMessages,
  providerRead: providerCrmApi.chatRead,
  providerInboxSummary: providerCrmApi.inboxSummary,
} as const;

/** Technician (employee) portal — every route returns only the logged-in technician's data. */
export const technicianApi = {
  profile: "technician/profile",
  password: "technician/profile/password",
  dashboard: "technician/dashboard",
  jobs: "technician/jobs",
  job: (id: string) => `technician/jobs/${id}`,
  jobClockIn: (id: string) => `technician/jobs/${id}/clock-in`,
  jobClockOut: (id: string) => `technician/jobs/${id}/clock-out`,
  /** GET / POST — notes on an assigned job (field updates; the office sees them) */
  jobNotes: (id: string) => `technician/jobs/${id}/notes`,
  estimateNotes: (id: string) => `technician/estimates/${id}/notes`,
  /** GET stages / PATCH one stage (status and/or note). */
  jobStages: (id: string) => `technician/jobs/${id}/stages`,
  estimateStages: (id: string) => `technician/estimates/${id}/stages`,
  /** POST: technician asks the office for a change order (reviewed on the job's Requests tab). */
  jobChangeRequests: (id: string) => `technician/jobs/${id}/change-requests`,
  jobCompletion: (id: string) => `technician/jobs/${id}/completion`,
  jobChangeOrderAccept: (id: string, orderId: string) => `technician/jobs/${id}/change-orders/${orderId}/accept`,
  estimates: "technician/estimates",
  estimate: (id: string) => `technician/estimates/${id}`,
  estimateClockIn: (id: string) => `technician/estimates/${id}/clock-in`,
  estimateClockOut: (id: string) => `technician/estimates/${id}/clock-out`,
  schedule: "technician/schedule",
  timeEntries: "technician/time-entries",
  activeEntry: "technician/time-entries/active",
  clockOutActive: "technician/time-entries/clock-out",
  /** POST — pause / restart the running timer (restart sends the device location) */
  pauseActive: "technician/time-entries/pause",
  resumeActive: "technician/time-entries/resume",
  /** POST — position while on the clock; leaving the site clocks out automatically */
  reportLocation: "technician/time-entries/location",
  payments: "technician/payments",
  /** One payout received: its job / order, clock-in sessions and balance. */
  payment: (id: string) => `technician/payments/${id}`,
  /** PUT { section } — mark a nav section's notifications read (persists badge reset) */
  sectionRead: "technician/notifications/read-section",
  badges: "technician/notifications/badges",
} as const;

/** Third-party contractor portal — every route returns only the logged-in contractor's data. */
export const contractorPortalApi = {
  profile: "contractor/profile",
  password: "contractor/profile/password",
  dashboard: "contractor/dashboard",
  jobs: "contractor/jobs",
  job: (id: string) => `contractor/jobs/${id}`,
  /** POST: accept a change order the office created from this contractor's request. */
  jobChangeOrderAccept: (id: string, orderId: string) => `contractor/jobs/${id}/change-orders/${orderId}/accept`,
  jobCompletion: (id: string) => `contractor/jobs/${id}/completion`,
  jobChangeRequests: (id: string) => `contractor/jobs/${id}/change-requests`,
  jobClockIn: (id: string) => `contractor/jobs/${id}/clock-in`,
  jobClockOut: (id: string) => `contractor/jobs/${id}/clock-out`,
  /** GET / POST — notes on an assigned job (field updates; the office sees them) */
  jobNotes: (id: string) => `contractor/jobs/${id}/notes`,
  /** GET stages / PATCH one stage (status and/or note). */
  jobStages: (id: string) => `contractor/jobs/${id}/stages`,
  activeEntry: "contractor/time-entries/active",
  /** POST — pause / restart the running timer (restart sends the device location) */
  pauseActive: "contractor/time-entries/pause",
  resumeActive: "contractor/time-entries/resume",
  /** POST — position while on the clock; leaving the site clocks out automatically */
  reportLocation: "contractor/time-entries/location",
  schedule: "contractor/schedule",
  changeRequests: "contractor/change-requests",
  payouts: "contractor/payouts",
  /** One payout: its job / order, balance, sessions and every payout on that work. */
  payout: (id: string) => `contractor/payouts/${id}`,
  badges: "contractor/notifications/badges",
  /** PUT { section } — reset a nav section's sidebar badge */
  sectionRead: "contractor/notifications/read-section",
} as const;

/** Authenticated in-app notifications (customer + provider + technician + contractor). */
export const notificationsApi = {
  list: "notifications",
  markRead: (id: string) => `notifications/${id}/read`,
  markAllRead: "notifications/mark-all-read",
  /** Pro sidebar: read one section's notifications (estimates / jobs / schedule / orders). */
  readSection: "notifications/read-section",
} as const;

/** Customer / provider ↔ admin direct messaging */
export const directChatApi = {
  admin: "direct-chats/admin",
  adminMessages: "direct-chats/admin/messages",
  adminRead: "direct-chats/admin/read",
} as const;

/** Customer: own Contact Us inquiries + admin responses. */
export const supportInquiriesApi = {
  list: "support-inquiries",
  detail: (id: string) => `support-inquiries/${id}`,
} as const;

/** AI Kitchen & Bath Redesigner (public). */
export const aiRedesignerApi = {
  catalog: "ai-redesigner/catalog",
  generations: "ai-redesigner/generations",
  generation: (id: string) => `ai-redesigner/generations/${id}`,
} as const;

export const uploadApi = {
  /** POST multipart field `image` → `{ image: url }` */
  image: "upload-image",
  file: "upload-file",
  document: "upload-file",
} as const;

/** Aliases used by upload helpers */
export const imageUpload = uploadApi.image;
export const FileUpload = uploadApi.file;
export const DocUpload = uploadApi.document;
