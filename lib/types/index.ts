export type UserRole = "customer" | "provider" | "admin";

export type UserStatus = "active" | "invited" | "suspended";

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string;
  role: UserRole;
  status: UserStatus;
  avatarUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Customer {
  id: string;
  userId: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  /** Profile image from linked user account (avatarUrl / profile.avatar). */
  avatarUrl?: string;
  addresses: ServiceAddress[];
  createdAt: string;
  updatedAt: string;
}

export interface ServiceAddress {
  id: string;
  label?: string;
  /** Preferred street / line-1 key (API: `address`). */
  address?: string;
  /** @deprecated Prefer `address`. Kept for older UI/API shapes. */
  street: string;
  unit?: string;
  city: string;
  state: string;
  zip: string;
  country: "US";
  /** Optional geo from Places / job.location.coordinates [lng, lat]. */
  latitude?: number | null;
  longitude?: number | null;
  lat?: number | null;
  lng?: number | null;
}

export type ServiceCategorySlug =
  | "plumbing"
  | "hvac"
  | "electrical"
  | "handyman"
  | "house-cleaning"
  | "roofing"
  | "landscaping"
  | "painting"
  | "bathroom-remodeling"
  | "pest-control";

export interface ServiceCategory {
  id: string;
  slug: ServiceCategorySlug;
  name: string;
  shortName: string;
  description: string;
  longDescription: string;
  commonServices: string[];
  benefits: string[];
  seoTitle: string;
  seoDescription: string;
  icon: string;
  /** Public path to the category hero image. Replaceable by CMS-managed media later. */
  image?: string;
  imageAlt?: string;
}

export interface Service {
  id: string;
  categoryId: string;
  name: string;
  slug: string;
  description: string;
}

export type RequestStatus =
  | "new"
  | "viewed"
  | "contacted"
  | "scheduled"
  | "estimate_sent"
  | "accepted"
  | "declined"
  | "converted_to_estimate"
  | "converted_to_job"
  | "closed";

export type RequestChannel = "marketplace" | "direct";

export interface ServiceRequest {
  id: string;
  customerId?: string;
  providerId?: string;
  categoryId: string;
  channel: RequestChannel;
  zip: string;
  city?: string;
  state?: string;
  details: string;
  preferredDate?: string;
  preferredTimeWindow?: string;
  /** Exact preferred start time on preferredDate, 24-hour "HH:MM". */
  preferredStartTime?: string;
  /** Provider-assigned calendar date for this lead. */
  scheduledDate?: string;
  photoUrls: string[];
  status: RequestStatus;
  createdAt: string;
  updatedAt: string;
}

export type EstimateStatus =
  | "site_visit"
  | "inspected"
  | "draft"
  | "scheduled"
  | "finalized"
  | "sent"
  | "accepted"
  | "rejected"
  | "expired"
  | "changes_requested"
  | "converted_to_job";

export type EstimateItemType = "labor" | "materials" | "equipment" | "services" | "miscellaneous";

export interface EstimateItem {
  id: string;
  estimateId: string;
  type: EstimateItemType;
  description: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  taxRate: number;
  discount: number;
  total: number;
  /** Optional material photos (URLs). Ignored for labor lines. */
  images?: string[];
  /** Named work section (e.g. Plumbing, Electrical). Empty = General. */
  section?: string;
  /** Spreadsheet: cost per unit and profit % (unitPrice stays what the customer pays). */
  unitCost?: number;
  profitPercent?: number;
  /** Where unitCost came from ("homedepot" lookup or typed "manual") — internal, never on the customer copy. */
  costSource?: "homedepot" | "manual" | "template" | "ai";
  costSku?: string;
  costZip?: string;
  costFetchedAt?: string;
  /** Optional add-on / alternative: shown, but not in the total and not carried to the job. */
  optional?: boolean;
  optionGroup?: string;
}

export interface EstimateSitePhoto {
  id: string;
  name: string;
  type: string;
  size: number;
  url: string;
  addedAt: string;
  actor?: string;
}

export interface EstimateSiteVisitRecord {
  id?: string;
  employeeId?: string;
  technician?: string;
  visitedAt?: string;
  accessNotes?: string;
  findings?: string;
  recommendations?: string;
  measurements?: string;
  photos: EstimateSitePhoto[];
  /** Optional label when multiple visits exist (e.g. "Visit 2"). */
  label?: string;
  scheduledAt?: string;
  createdAt?: string;
  /** True after schedule until notes/photos are saved for this visit. */
  detailsPending?: boolean;
}

export interface Estimate {
  id: string;
  number: string;
  title?: string;
  /** "site_assessment": price-less draft the AI receptionist created with a booked visit. */
  type?: string;
  /** "ai_receptionist" when the AI receptionist drafted it from a phone call. */
  source?: string;
  providerId: string;
  customerId: string;
  customerName?: string;
  customerPhone?: string;
  customerEmail?: string;
  requestId?: string;
  jobId?: string;
  invoiceId?: string;
  serviceId?: string;
  propertyAddress: ServiceAddress;
  status: EstimateStatus;
  issuedAt: string;
  expiresAt?: string;
  notes?: string;
  terms?: string;
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  items: EstimateItem[];
  attachments?: EstimateAttachmentItem[] | string[];
  /** Primary / latest site visit (backward compatible). */
  siteVisit?: EstimateSiteVisitRecord;
  /** All site visits for this estimate (multi-visit support). */
  siteVisits?: EstimateSiteVisitRecord[];
  /** Provider-assigned calendar date for this estimate. */
  scheduledDate?: string;
  /** Stages of a larger project, each with its own duration, dates and progress. */
  stages?: import("@/lib/project-stages").ProjectStage[];
  /** Customer digital acceptance (when signed). */
  signature?: EstimateSignature;
  /** Provider / company authorization signature from Send for approval. */
  companySignature?: EstimateSignature;
  shareToken?: string;
  shareUrl?: string;
  isArchived?: boolean;
  isArchieved?: boolean;
  logs?: EstimateLog[];
  activities?: EstimateActivity[];
  /** Customer revision requests — kept off the estimate document notes. */
  changeRequests?: EstimateChangeRequest[];
  /** Customer-visible notices when the pro revises a shared estimate. */
  customerUpdates?: EstimateCustomerUpdate[];
  createdAt: string;
  updatedAt: string;
}

export interface EstimateChangeRequest {
  id?: string;
  reason: string;
  at: string;
  addressedAt?: string | null;
}

export interface EstimateCustomerUpdate {
  id?: string;
  summary: string;
  details?: string;
  totalBefore?: number | null;
  totalAfter?: number | null;
  at: string;
}

export interface EstimateLog {
  id: string;
  actor: string;
  action: string;
  details?: string;
  timestamp: string;
}

export interface EstimateActivity {
  id: string;
  estimateId?: string;
  jobId?: string;
  title: string;
  description: string;
  actor?: string;
  createdAt: string;
  updatedAt?: string;
}

export type JobActivity = EstimateActivity;

export interface EstimateAttachmentItem {
  name: string;
  attachment: string;
}

export interface EstimateSignature {
  signedBy: string;
  signedAt: string;
  ipAddress?: string;
  /** Base64/data-URL of customer signature when returned from CRM. */
  imageBase64?: string;
}

export type JobStatus =
  | "unscheduled"
  | "scheduled"
  | "dispatched"
  | "en_route"
  | "on_site"
  | "in_progress"
  | "on_hold"
  | "waiting_parts"
  | "needs_return"
  | "completed"
  | "invoiced"
  | "paid"
  | "cancelled";

export interface JobItem {
  id: string;
  jobId: string;
  source: "estimate" | "change_order";
  description: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  total: number;
  /** When known (e.g. from EstimateItem.type). Prefer over description heuristics. */
  kind?: "labor" | "materials" | "equipment";
  /** Optional material photos (URLs). Ignored for labor lines. */
  images?: string[];
  /** Named work section (e.g. Plumbing). Empty = General. */
  section?: string;
}

export type ChangeOrderStatus =
  | "draft"
  | "pending_approval"
  | "approved"
  | "rejected"
  | "cancelled";

export interface ChangeOrder {
  id: string;
  jobId: string;
  number: string;
  /** Short reason / summary title from the API. */
  title?: string;
  description: string;
  status: ChangeOrderStatus;
  items: JobItem[];
  total: number;
  customerNotes?: string;
  internalNotes?: string;
  customerNote?: string;
  attachments?: string[];
  estimateId?: string;
  invoiceId?: string;
  /** The change order's own invoice — never merged into the job invoice. */
  billingInvoiceId?: string;
  billingInvoiceNumber?: string;
  approvedBy?: string;
  approvedAt?: string;
  rejectedBy?: string;
  rejectedAt?: string;
  sentAt?: string;
  /** Set when it came from a technician / contractor request. */
  requestedBy?: { participantType: "contractor" | "technician"; name: string };
  /** The requester's confirmation of the written-up scope. */
  fieldAcceptance?: { status: "pending" | "accepted"; acceptedAt?: string; acceptedBy?: string };
  createdAt: string;
  updatedAt: string;
}

/** A contractor on a job: who, plus the outsourced scope and how it is paid. */
export interface JobContractorAssignment {
  contractorId: string;
  name: string;
  trade?: string;
  /** Contractor has an active portal login (chat / proof uploads possible). */
  hasPortalAccess?: boolean;
  /** Short title of the contractor's part of the job. */
  title: string;
  instructions: string;
  /** Contractor's own start / end (ISO); separate from the technician schedule. */
  startAt: string | null;
  endAt: string | null;
  payType: "hourly" | "fixed";
  payRate: number;
  estimatedHours: number;
}

export interface Job {
  id: string;
  number: string;
  title?: string;
  providerId: string;
  customerId: string;
  estimateId: string;
  serviceId?: string;
  address: ServiceAddress;
  assignedTo?: string;
  /** First assigned technician (employee) id from API (when available). */
  assignedEmployeeId?: string;
  /** Every assigned technician (employee) id. */
  assignedEmployeeIds?: string[];
  /** Real names of the assigned technicians by id (from the populated job; the team list may not be loaded). */
  assignedEmployeeNames?: Record<string, string>;
  /** Trade per technician id (crew cards). */
  assignedEmployeeTrades?: Record<string, string>;
  /** Third-party contractors on the job with their scope + pay terms. */
  crewContractors?: JobContractorAssignment[];
  /** Convenience label when API embeds customer. */
  customerName?: string;
  scheduledAt?: string;
  dueAt?: string;
  status: JobStatus;
  notes?: string;
  items: JobItem[];
  changeOrders: ChangeOrder[];
  attachments?: string[];
  invoiceId?: string;
  /** Soft-archive — independent of lifecycle status. */
  isArchived?: boolean;
  /** User-facing workflow activities (separate from jobLogs). */
  activities?: JobActivity[];
  createdAt: string;
  updatedAt: string;
}

export type InvoiceStatus =
  | "draft"
  | "sent"
  | "partially_paid"
  | "paid"
  | "overdue"
  | "cancelled";

export interface InvoiceItem {
  id: string;
  invoiceId: string;
  source: "estimate" | "change_order" | "adjustment";
  description: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  total: number;
  /** When known from API `kind` / editor. Prefer over description heuristics. */
  kind?: "labor" | "materials" | "equipment";
  /** Optional material photos (URLs). Ignored for labor lines. */
  images?: string[];
  /** Named work section (e.g. Plumbing). Empty = General. */
  section?: string;
}

export interface Invoice {
  id: string;
  number: string;
  providerId: string;
  customerId: string;
  /** Populated convenience fields when API embeds customer. */
  customerName?: string;
  customerPhone?: string;
  customerEmail?: string;
  jobId?: string;
  estimateId?: string;
  /** "change_order" = separate invoice for one approved job change order. */
  invoiceType?: "standard" | "change_order";
  changeOrderId?: string;
  changeOrderNumber?: string;
  changeOrderTitle?: string;
  /** Warranty / no-charge visit: the only way a $0 invoice can be sent. */
  isWarrantyVisit?: boolean;
  status: InvoiceStatus;
  issuedAt: string;
  dueAt?: string;
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  amountPaid: number;
  /** Customer-entered payments on this invoice still waiting for the Pro's confirmation. */
  awaitingConfirmation?: number;
  balanceDue: number;
  /** Alias some API payloads use for remaining balance. */
  balance?: number;
  /** Optional display title/subject from older or alternate payloads. */
  subject?: string;
  title?: string;
  items: InvoiceItem[];
  address?: ServiceAddress;
  notes?: string;
  terms?: string;
  /** Soft-archive — independent of lifecycle status. */
  isArchived?: boolean;
  attachments?: EstimateAttachmentItem[] | string[];
  createdAt: string;
  updatedAt: string;
}

export type PaymentMethodType = "card" | "ach" | "check" | "cash";

export type PaymentStatus = "pending" | "processing" | "succeeded" | "failed" | "refunded";

export interface Payment {
  id: string;
  /** Human-readable payment number (never the raw Mongo ObjectId). */
  number?: string;
  invoiceId: string;
  scheduleId?: string;
  amount: number;
  method: PaymentMethodType;
  status: PaymentStatus;
  paidAt?: string;
  dueAt?: string;
  createdAt: string;
  /** Soft-archive on the provider Payments board. */
  isArchived?: boolean;
  /** Populated convenience fields from API. */
  customerId?: string;
  customerName?: string;
  customerPhone?: string;
  customerEmail?: string;
  invoiceNumber?: string;
  jobId?: string;
  notes?: string;
  transactionReference?: string;
  proofUrl?: string;
  /** Who entered the payment: provider (manual record) or customer (self-pay). */
  recordedBy?: "provider" | "customer";
  recordedByName?: string;
  /** Customer-entered payments wait for the Pro: "pending" doesn't count in the wallet yet. */
  confirmationStatus?: "confirmed" | "pending" | "rejected";
}

export type PaymentScheduleType = "upfront" | "completion" | "milestone";

export interface PaymentScheduleItem {
  id: string;
  label: string;
  percent?: number;
  amount: number;
  due: "on_approval" | "on_start" | "on_progress" | "on_completion" | "custom";
  dueAt?: string;
}

export interface PaymentSchedule {
  id: string;
  invoiceId: string;
  type: PaymentScheduleType;
  items: PaymentScheduleItem[];
}

export type BillingInterval = "month" | "year";

export interface SubscriptionPlan {
  id: string;
  name: string;
  slug: string;
  description: string;
  price: number;
  currency: "USD";
  interval: BillingInterval;
  features: string[];
  limits: Record<string, number | string | boolean>;
  highlighted?: boolean;
  ctaLabel: string;
  isActive: boolean;
  sortOrder: number;
}

export type SubscriptionStatus =
  | "trialing"
  | "active"
  | "past_due"
  | "canceled"
  | "incomplete";

export interface Subscription {
  id: string;
  providerId: string;
  planId: string;
  status: SubscriptionStatus;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  cancelAtPeriodEnd: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface WorkingHours {
  day:
    | "monday"
    | "tuesday"
    | "wednesday"
    | "thursday"
    | "friday"
    | "saturday"
    | "sunday";
  open: string | null;
  close: string | null;
  closed: boolean;
}

export interface Review {
  id: string;
  providerId: string;
  customerName: string;
  rating: number;
  title?: string;
  body: string;
  serviceName?: string;
  createdAt: string;
  isDemo: boolean;
}

export interface Provider {
  id: string;
  slug: string;
  /** Clean public URL from the API (/pros/state/city/category/company); null → /pros/{slug}. */
  seoPath?: string | null;
  companyName: string;
  logoInitials: string;
  logoUrl?: string;
  /** Optional card cover photo. Falls back to the first category image. */
  coverImage?: string;
  /** Extra portfolio photos. Combined with cover and category images for the swiper. */
  images?: string[];
  /** Starting / base price in USD. */
  startingPrice?: number;
  description: string;
  rating: number;
  reviewCount: number;
  yearsInBusiness: number;
  licensed: boolean;
  insured: boolean;
  categoryIds: string[];
  /** Fallback badge labels when categoryIds are not in the static catalog (API pros). */
  serviceLabels?: string[];
  serviceArea: string[];
  /** Covered city / area names (card "Covers Denver, Boulder…"); ZIP-only listings have none. */
  coverageAreaNames?: string[];
  /** Optional real map pins from API coverage neighborhoods. */
  coveragePoints?: {
    zip: string;
    name: string;
    lat: number;
    lng: number;
  }[];
  street: string;
  city: string;
  state: string;
  zip: string;
  lat: number;
  lng: number;
  phone: string;
  email: string;
  website?: string;
  contact?: {
    name: string;
    role: string;
  };
  social?: {
    facebook?: string;
    google?: string;
    instagram?: string;
    x?: string;
  };
  workingHours: WorkingHours[];
  gallery: string[];
  foundedYear: number;
  employeeCount: string;
  paymentMethods?: string[];
  reviews: Review[];
  featured?: boolean;
  /** Premium Business Profile: listed first in city / state searches and shows the Premium badge. */
  isPremium?: boolean;
  premiumExpiresAt?: string;
  /**
   * Listing added from public business data that its owner hasn't claimed yet: shown like any Pro,
   * but quotes / chat / bookings are blocked with a toast (lib/unclaimed-listing.ts).
   */
  isUnclaimedScrapedPro?: boolean;
  /** Listing made from public business data (scraper). With isClaimed false = unclaimed listing. */
  isScraped?: boolean;
  /** False only while a scraped / admin-prefilled listing hasn't been claimed by its owner. */
  isClaimed?: boolean;
  /** Rating from the listing's source (Google), shown labelled — never mixed into our reviews. */
  externalRating?: ExternalRating | null;
  /** Miles from the searched point, when the list API was given coordinates (location.distanceMiles). */
  distanceMiles?: number | null;
}

export interface ExternalRating {
  source: string;
  average: number;
  totalReviews: number;
}

export interface ProviderProject {
  slug: string;
  title: string;
  summary: string;
  location: string;
  completedOn: string;
  categoryName: string;
  subcategoryName?: string;
  cover: string;
  images: string[];
  details: string[];
}

export type BlogCategorySlug =
  | "homeowners"
  | "service-business"
  | "platform"
  | "maintenance";

export interface BlogCategory {
  id: string;
  slug: BlogCategorySlug;
  name: string;
  description: string;
}

export interface BlogAuthor {
  id: string;
  name: string;
  role: string;
  initials: string;
}

export interface BlogPost {
  id: string;
  slug: string;
  title: string;
  description: string;
  content: string[];
  categoryId: string;
  authorId: string;
  publishedAt: string;
  updatedAt: string;
  readTimeMinutes?: number;
  imageAlt: string;
  image?: string;
  featured?: boolean;
}

export interface PublicBlogComment {
  _id?: string;
  id?: string;
  parentId?: string | null;
  rootId?: string | null;
  authorName: string;
  authorEmail?: string;
  userId?: string | null;
  comment?: string;
  body?: string;
  isAdminReply?: boolean;
  isPinned?: boolean;
  isFlagged?: boolean;
  isDisabled?: boolean;
  isDeleted?: boolean;
  isFlaggedUser?: boolean;
  flaggedUserReason?: string;
  depth?: number;
  createdAt?: string;
  updatedAt?: string;
  replies?: PublicBlogComment[];
}

export interface PublicBlogItem {
  _id: string;
  title: string;
  slug: string;
  description: string;
  category: string;
  /** customer → /blog, pro → /pros/blog, both → both blogs (see lib/data/blog-audience.ts). */
  audience?: "customer" | "pro" | "both" | null;
  content?: string;
  image?: string;
  coverImage?: string;
  thumbnail?: string;
  meta?: {
    title?: string;
    description?: string;
    keywords?: string[];
  };
  status?: string;
  publishedAt?: string;
  isPin?: boolean;
  commentsEnabled?: boolean;
  viewCount?: number;
  likeCount?: number;
  createdAt?: string;
  updatedAt?: string;
  commentCount?: number;
  comments?: PublicBlogComment[];
  authorName?: string;
  readTimeMinutes?: number;
}

export interface BlogsPagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface PublicBlogsResponse {
  data: PublicBlogItem[];
  pagination: BlogsPagination;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
  category?:
    | "customers"
    | "providers"
    | "bookings"
    | "estimates"
    | "payments"
    | "subscriptions"
    | "jobs";
}

export interface Testimonial {
  id: string;
  quote: string;
  name: string;
  role: string;
  company?: string;
  audience: "customer" | "provider";
  isDemo: true;
}

export interface NavItem {
  label: string;
  href: string;
  description?: string;
}
