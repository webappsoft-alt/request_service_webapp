/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import type { Socket } from "socket.io-client";

/**
 * Shared socket API used with SocketProvider.
 * Connection is created only by SocketProvider — these helpers emit/listen on that one instance.
 */

export type RealtimeEvents = {
  /** Technician ↔ provider chat (technician user room, provider room, admins). */
  "techchat:message": {
    threadId: string;
    message: import("@/lib/api/technician-chat-client").TechChatMessage;
    thread: import("@/lib/api/technician-chat-client").TechChatThread;
  };
  "techchat:read": { threadId: string; reader: "technician" | "provider"; readAt: string };
  /** `deliveredTo` just connected: the other side's messages to them reached their app (✓ → ✓✓). */
  "techchat:delivered": { threadId: string; deliveredTo: "technician" | "provider"; deliveredAt: string };
  "techchat:typing": { threadId: string; from: "technician" | "provider"; isTyping: boolean };
  "techchat:unread": { total: number };
  /** Provider room: a technician shared their live position. */
  "technician:location": {
    employeeId: string;
    name?: string;
    lat: number;
    lng: number;
    accuracy?: number | null;
    at: string;
  };
  /** Technician portal: which lists changed (jobs, estimates, schedule, dashboard). */
  "technician:refresh": {
    scopes?: string[];
    type?: string;
    data?: Record<string, unknown>;
    at?: string;
  };
  /** Contractor portal: which lists changed (jobs, changeRequests, payouts, dashboard). */
  "contractor:refresh": {
    scopes?: string[];
    type?: string;
    data?: Record<string, unknown>;
    at?: string;
  };
  /** Provider room: a contractor submission was created or reviewed (counts come via provider:inbox-counts). */
  "contractor:requests": {
    requestId?: string;
    status?: string;
    at?: string;
  };
  /** Clock-in / clock-out — sent to the provider room and the technician. */
  TIME_ENTRY_UPDATED: {
    entry?: Record<string, unknown>;
  };
  /** Provider room: a technician / subcontractor on the clock reported a position (live map). */
  WORKER_LOCATION_UPDATED: {
    workerId?: string;
    participantType?: "technician" | "contractor";
    lat?: number;
    lng?: number;
    accuracyMeters?: number | null;
    source?: string;
    at?: string;
    clockedIn?: boolean;
    paused?: boolean;
  };
  /** Provider room: a technician payout was recorded. */
  TECHNICIAN_PAYMENT_UPDATED: {
    payment?: Record<string, unknown>;
    employeeId?: string;
    jobId?: string | null;
  };
  "socket:ready": {
    ok: boolean;
    role?: string;
    userId?: string | null;
    providerId?: string | null;
    guestEmail?: string | null;
  };
  CHAT_MESSAGE: {
    threadId: string;
    message: {
      id: string;
      from: "customer" | "provider" | "admin";
      text: string;
      at: string;
      isRead?: boolean;
      readAt?: string;
      attachments?: Array<{
        id?: string;
        name?: string;
        url: string;
        type?: string;
      }>;
    };
    thread?: unknown;
  };
  CHAT_THREAD_UPDATED: Record<string, unknown> & { id?: string };
  CHAT_TYPING: {
    threadId: string;
    from: "customer" | "provider" | "admin";
    isTyping: boolean;
  };
  CHAT_READ_RECEIPT: {
    threadId: string;
    readBy: "customer" | "provider" | "admin";
    readAt: string;
    unreadForProvider?: number;
    unreadForCustomer?: number;
    unreadForAdmin?: number;
  };
  DIRECT_CHAT_MESSAGE: {
    chatId?: string;
    peerUserId?: string;
    message?: Record<string, unknown>;
    chat?: Record<string, unknown>;
  };
  DIRECT_CHAT_READ: {
    chatId?: string;
    peerUserId?: string;
    unreadForAdmin?: number;
    unreadForPeer?: number;
  };
  USER_PRESENCE: {
    userId: string;
    isOnline: boolean;
    lastSeen?: string;
    lastActiveAt?: string;
  };
  SUPPORT_PRESENCE: {
    isOnline: boolean;
    support?: boolean;
    role?: string;
    lastSeen?: string;
  };
  "presence:snapshot": {
    users: Array<{
      userId?: string | null;
      guestEmail?: string | null;
      role?: string | null;
      isOnline: boolean;
      lastSeen?: string;
    }>;
    supportOnline?: boolean;
    at?: string;
  };
  "chat:presence": {
    userId: string;
    isOnline: boolean;
    lastSeen?: string;
    lastActiveAt?: string;
  };
  NEW_NOTIFICATION: {
    id?: string;
    title?: string;
    message?: string;
    type?: string;
    data?: Record<string, unknown>;
    notification?: Record<string, unknown>;
    /** Recipient's unread total after this one was saved (newer backends). */
    unreadCount?: number;
  };
  /** User room: bell items were read (here or in another tab/device). */
  NOTIFICATIONS_READ: {
    ids?: string[];
    all?: boolean;
    unreadCount?: number;
  };
  /** The customer's saved preferences, after a save on any of their tabs or devices. */
  CUSTOMER_PREFERENCES_UPDATED: Record<string, unknown>;
  CUSTOMER_BADGE_INVALIDATE: {
    reason?: string;
    threadId?: string;
    orderId?: string;
    estimateId?: string;
    invoiceId?: string;
  };
  LEAD_CREATED: {
    id: string;
    number?: string;
    href?: string;
  };
  INBOX_SUMMARY_INVALIDATE: {
    reason?: string;
    threadId?: string;
    kinds?: string[];
  };
  /** Provider sidebar badge counts — pushed over the shared socket (no REST). */
  /** Technician portal sidebar: section badges + unread team chat (on connect / on request). */
  "technician:badge-counts": {
    badges?: { jobs?: number; estimates?: number; schedule?: number; payments?: number };
    chatUnread?: number | null;
  };
  /** Contractor portal sidebar: section badges + unread team chat (on connect / on request). */
  "contractor:badge-counts": {
    badges?: { jobs?: number; changeRequests?: number; payouts?: number };
    chatUnread?: number | null;
  };
  "provider:inbox-counts": {
    /** Contractor submissions awaiting the pro's review (Pending reviews badge). */
    contractorReviews?: { completions?: number; changeOrders?: number; total?: number };
    /** Unread technician / contractor chat (part of the Messages badge). */
    teamChatUnread?: number | null;
    newLeads?: number;
    unreadChats?: number;
    pendingOrders?: number;
    pendingEstimates?: number;
    total?: number;
    reason?: string;
    kinds?: string[];
    inboxAck?: {
      leadsSeenAt?: string | null;
      ordersSeenAt?: string | null;
      estimatesSeenAt?: string | null;
    } | null;
  };
  ESTIMATE_CREATED: {
    id?: string;
    opportunityId?: string;
    number?: string;
    source?: string;
    customerName?: string;
    title?: string;
    href?: string;
    /** "site_assessment" when the AI receptionist booked an on-site visit. */
    type?: string;
    visitAt?: string;
    visitLabel?: string;
  };
  ESTIMATE_ACCEPTED: {
    estimateId?: string;
    number?: string;
    href?: string;
    customerName?: string;
  };
  ESTIMATE_SENT: {
    estimateId?: string;
    number?: string;
    href?: string;
    shareUrl?: string;
  };
  SERVICE_SCHEDULED: {
    kind?: string;
    recordId?: string;
    number?: string;
    scheduledDate?: string;
    href?: string;
    title?: string;
    message?: string;
  };
  ESTIMATE_UPDATED: {
    estimateId?: string;
    number?: string;
    status?: string;
    href?: string;
    providerId?: string;
  };
  ESTIMATE_CHANGES_REQUESTED: {
    estimateId?: string;
    number?: string;
    status?: string;
    reason?: string;
    href?: string;
    providerId?: string;
  };
  INVOICE_SENT: {
    invoiceId?: string;
    number?: string;
    href?: string;
  };
  PAYMENT_RECEIVED: {
    invoiceId?: string;
    paymentId?: string;
    number?: string;
    amount?: number;
    href?: string;
  };
  ORDER_UPDATED: Record<string, unknown>;
  /** Provider room: a card moved on the pipeline board (by anyone in the company). */
  PIPELINE_UPDATED: import("@/lib/api/pipeline-client").PipelineMoveResult;
  /** Provider room: a lead / estimate / job / invoice changed anywhere — refetch the board. */
  PIPELINE_INVALIDATE: { at: string };
  LEAD_STATUS_UPDATED: {
    id: string;
    status: string;
    requestId?: string;
    number?: string;
  };
  REQUEST_STATUS_UPDATED: {
    id: string;
    status: string;
    requestId?: string;
    number?: string;
  };
  LEAD_UPDATED: {
    id: string;
    status?: string;
    [key: string]: unknown;
  };
  REQUEST_UPDATED: {
    id: string;
    status?: string;
    [key: string]: unknown;
  };
  "lead:status": {
    id: string;
    status: string;
  };
  "request:status": {
    id: string;
    status: string;
  };
};

export const SOCKET_AUTH_EVENT = "rs-socket-auth";

export type SocketAuthDetail = {
  token?: string | null;
  guestEmail?: string | null;
  /** Guest chat token for guestEmail (the socket refuses a guest e-mail without it). */
  guestToken?: string | null;
  disconnect?: boolean;
};

type AnyHandler = (...args: any[]) => void;

/** Filled only by SocketProvider — never create io() here. */
let sharedSocket: Socket | null = null;

const listenerRegistry = new Map<string, Set<AnyHandler>>();

function attachRegistry(socket: Socket) {
  for (const [event, handlers] of listenerRegistry) {
    for (const handler of handlers) {
      socket.off(event, handler);
      socket.on(event, handler);
    }
  }
}

function detachRegistry(socket: Socket) {
  for (const [event, handlers] of listenerRegistry) {
    for (const handler of handlers) {
      socket.off(event, handler);
    }
  }
}

/** Internal: SocketProvider registers the live connection. */
export function bindSharedSocket(socket: Socket | null) {
  if (sharedSocket === socket) return;
  if (sharedSocket) detachRegistry(sharedSocket);
  sharedSocket = socket;
  if (socket) attachRegistry(socket);
}

export function getSocket() {
  return sharedSocket;
}

/** @deprecated Prefer getSocket() — same shared provider instance. */
export function getRealtimeSocket() {
  return sharedSocket;
}

/** Tell SocketProvider to use guest/token auth on the shared connection. */
export function connectSocket(options: {
  token?: string | null;
  guestEmail?: string | null;
}) {
  if (typeof window === "undefined") return getSocket();
  window.dispatchEvent(
    new CustomEvent<SocketAuthDetail>(SOCKET_AUTH_EVENT, {
      detail: {
        token: options.token ?? null,
        guestEmail: options.guestEmail ?? null,
      },
    }),
  );
  return getSocket();
}

/** @deprecated Use connectSocket — does not create a connection. */
export function connectRealtime(options: {
  token?: string | null;
  guestEmail?: string | null;
}) {
  return connectSocket(options);
}

export function disconnectSocket() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<SocketAuthDetail>(SOCKET_AUTH_EVENT, {
      detail: { token: null, guestEmail: null, disconnect: true },
    }),
  );
}

/** @deprecated Use disconnectSocket. */
export function disconnectRealtime() {
  disconnectSocket();
}

export function joinChatThread(threadId: string) {
  if (!sharedSocket || !threadId) return;
  sharedSocket.emit("chat:join", { threadId });
  sharedSocket.emit("join", { room: `thread:${threadId}`, threadId });
  sharedSocket.emit("join:thread", { threadId });
}

export function leaveChatThread(threadId: string) {
  if (!sharedSocket || !threadId) return;
  sharedSocket.emit("chat:leave", { threadId });
  sharedSocket.emit("leave", { room: `thread:${threadId}`, threadId });
  sharedSocket.emit("leave:thread", { threadId });
}

export function emitChatTyping(
  threadId: string,
  isTyping: boolean,
  from?: "customer" | "provider" | "admin",
) {
  if (!sharedSocket || !threadId) return;
  sharedSocket.emit("chat:typing", {
    threadId: String(threadId),
    isTyping: Boolean(isTyping),
    ...(from ? { from } : {}),
  });
}

export function emitChatMarkRead(threadId: string) {
  if (!sharedSocket || !threadId) return;
  sharedSocket.emit("chat:mark_read", { threadId });
}

/** Request provider sidebar badge counts over the shared socket (no REST). */
/** Ask for the technician / contractor sidebar badge counts (answered with `<role>:badge-counts`). */
export function requestFieldBadgeCounts(role: "technician" | "contractor") {
  if (!sharedSocket) return;
  const event = `${role}:badge-counts:get`;
  if (sharedSocket.connected) {
    sharedSocket.emit(event);
    return;
  }
  sharedSocket.once("connect", () => {
    sharedSocket?.emit(event);
  });
}

export function requestProviderInboxCounts() {
  if (!sharedSocket) return;
  if (sharedSocket.connected) {
    sharedSocket.emit("provider:inbox-counts:get");
    return;
  }
  // Queue until the shared socket connects (crm mounts often before connect).
  sharedSocket.once("connect", () => {
    sharedSocket?.emit("provider:inbox-counts:get");
  });
}

/** Persist badge ACK when opening Leads / Orders / Estimates (socket, not REST). */
export function ackProviderInboxBadges(
  kinds: Array<"leads" | "orders" | "estimates">,
) {
  if (!sharedSocket || !kinds?.length) return;
  sharedSocket.emit("provider:inbox-ack", { kinds });
}

export function queryPresence(
  userIds: string | string[],
  onResult?: (
    results: Array<{
      userId: string;
      isOnline: boolean;
      lastSeen?: string;
      lastActiveAt?: string;
    }>,
  ) => void,
) {
  if (!sharedSocket || !userIds) return;
  const list = (Array.isArray(userIds) ? userIds : [userIds])
    .map((id) => String(id || "").trim())
    .filter(Boolean);
  const validUserIds = list.filter((id) => /^[0-9a-fA-F]{24}$/.test(id));
  if (!validUserIds.length) return;

  sharedSocket.emit(
    "presence:query",
    { userIds: validUserIds, userId: validUserIds[0] },
    (response: any) => {
      if (response?.ok && Array.isArray(response.data)) {
        onResult?.(response.data);
      }
    },
  );
}

/** Subscribe to a socket event on the shared SocketProvider connection. */
export function onSocketEvent<E extends keyof RealtimeEvents>(
  event: E,
  handler: (payload: RealtimeEvents[E]) => void,
) {
  const eventName = event as string;
  const listener = handler as AnyHandler;

  let handlers = listenerRegistry.get(eventName);
  if (!handlers) {
    handlers = new Set();
    listenerRegistry.set(eventName, handlers);
  }
  handlers.add(listener);

  // Capture the socket we attach to — cleanup must off THIS instance even if
  // bindSharedSocket(null) already ran (otherwise orphaned handlers stack toasts).
  const attachedTo = sharedSocket;
  if (attachedTo) {
    attachedTo.off(eventName, listener);
    attachedTo.on(eventName, listener);
  }

  return () => {
    handlers?.delete(listener);
    if (handlers && handlers.size === 0) {
      listenerRegistry.delete(eventName);
    }
    attachedTo?.off(eventName, listener);
    if (sharedSocket && sharedSocket !== attachedTo) {
      sharedSocket.off(eventName, listener);
    }
  };
}

/** @deprecated Use onSocketEvent. */
export function onRealtime<E extends keyof RealtimeEvents>(
  event: E,
  handler: (payload: RealtimeEvents[E]) => void,
) {
  return onSocketEvent(event, handler);
}

/** Technician ↔ provider chat typing pulse (server checks thread membership). */
export function emitTechChatTyping(threadId: string, isTyping: boolean) {
  if (!sharedSocket || !threadId) return;
  sharedSocket.emit("techchat:typing", { threadId, isTyping });
}

export function emitLeadStatusChange(id: string, status: string) {
  if (!sharedSocket || !id) return;
  sharedSocket.emit("lead:status", { id, status });
  sharedSocket.emit("request:status", { id, status });
  sharedSocket.emit("LEAD_STATUS_UPDATED", { id, status });
  sharedSocket.emit("REQUEST_STATUS_UPDATED", { id, status });
}
