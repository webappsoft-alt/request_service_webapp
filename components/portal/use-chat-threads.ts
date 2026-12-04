"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useCrmApiData } from "@/components/portal/use-crm-api-data";
import {
  listProviderChatThreads,
  listProviderChatThreadsPage,
  getProviderChatThread,
  type ProviderChatFilter,
  type ProviderChatPage,
  markProviderChatRead,
  sendProviderChatMessage,
  fetchAdminDirectChatForPeer,
  sendAdminDirectChatMessage,
  markAdminDirectChatReadForPeer,
  ADMIN_DIRECT_THREAD_ID,
} from "@/lib/api/chat-client";
import { mapAdminDirectChat, mapChatThread } from "@/lib/api/crm-mappers";
import { usePortalWorkspace } from "@/components/portal/use-portal-workspace";
import { useAppSelector } from "@/store/hooks";
import { selectAuth, selectAuthUser } from "@/store/authSlice";
import { getAuthToken, getAuthUser } from "@/components/api/apiFuntions";
import {
  appendChatMessage,
  listChatThreads,
  markChatRead,
  subscribeChat,
  withLatestReceipts,
  type ChatAttachment,
  type ChatRole,
  type ChatThread,
} from "@/lib/booking/chat-store";
import { compareChatThreadsByUnreadThenRecent } from "@/lib/chat-format";
import { markUnreadChatNotificationsReadForThread } from "@/lib/api/notifications-client";
import { logError } from "@/lib/safe-log";

const EMPTY: ChatThread[] = [];
const snapshots = new Map<string, { raw: string; value: ChatThread[] }>();

/** Thread the provider currently has open in Messages (skip unread bump while viewing). */
export const providerActiveThreadIdRef: { current: string | null } = {
  current: null,
};

function snapshotFor(email: string) {
  if (typeof window === "undefined") return EMPTY;
  const raw = window.localStorage.getItem(`rs-chat-threads:${email}`) ?? "";
  const cached = snapshots.get(email);
  if (cached && cached.raw === raw) return cached.value;
  const value = listChatThreads(email);
  snapshots.set(email, { raw, value });
  return value;
}

/**
 * Safely merge incoming threads from API or snapshot with existing local threads.
 * Existing local messages (including real-time socket messages) are ALWAYS preserved,
 * preventing them from being wiped out by stale snapshots or partial API responses.
 */
function mergeThreads(existing: ChatThread[], incoming: ChatThread[]): ChatThread[] {
  if (existing.length === 0) return incoming;
  const map = new Map(existing.map((t) => [t.id, t]));
  const result: ChatThread[] = [];

  for (const inc of incoming) {
    const prev = map.get(inc.id);
    if (!prev) {
      result.push(inc);
      continue;
    }
    map.delete(inc.id);
    const existingMsgIds = new Set(
      prev.messages.map((m) => m.id || (m as any)._id).filter(Boolean),
    );
    const newFromInc = (inc.messages || []).filter(
      (m) => !existingMsgIds.has(m.id || (m as any)._id),
    );
    result.push({
      ...inc,
      updatedAt:
        prev.updatedAt && prev.updatedAt > inc.updatedAt ? prev.updatedAt : inc.updatedAt,
      messages: [...withLatestReceipts(prev.messages, inc.messages), ...newFromInc],
    });
  }

  for (const remaining of map.values()) {
    result.push(remaining);
  }

  return result.sort((a, b) =>
    compareChatThreadsByUnreadThenRecent(
      a,
      b,
      (thread) => thread.unreadForProvider || 0,
    ),
  );
}

type ChatPaging = {
  page: number;
  hasMore: boolean;
  total: number;
  counts: ProviderChatPage["counts"];
};

const NO_PAGING: ChatPaging = { page: 0, hasMore: false, total: 0, counts: null };

/**
 * Provider chat threads.
 * - `paged` (Messages page): 10 threads per page, unread first; search and tab filter run on the
 *   server; `loadMore()` fetches the next page (infinite scroll); `counts` has the tab totals.
 * - `match` (request detail): only the thread(s) for that request / customer email.
 * - Neither: the previous behaviour (one list of up to 100 threads).
 */
export function useChatThreads(options?: {
  enabled?: boolean;
  paged?: { q: string; filter: ProviderChatFilter };
  match?: { requestId?: string | null; email?: string | null };
}) {
  const isEnabled = options?.enabled ?? true;
  const pagedMode = Boolean(options?.paged);
  const pagedQ = options?.paged?.q.trim() ?? "";
  const pagedFilter: ProviderChatFilter = options?.paged?.filter ?? "all";
  const matchRequestId = options?.match?.requestId || "";
  const matchEmail = (options?.match?.email || "").trim().toLowerCase();
  const queryKey = `${pagedMode}|${pagedQ}|${pagedFilter}|${matchRequestId}|${matchEmail}`;
  const { session, provider } = usePortalWorkspace();
  const crm = useCrmApiData();
  const auth = useAppSelector(selectAuth);
  const user = useAppSelector(selectAuthUser);
  const token = auth.token || (typeof window !== "undefined" ? getAuthToken() : null);
  const activeUser = user ?? (typeof window !== "undefined" ? getAuthUser() : null);
  const roleStr = String(activeUser?.role || auth.role || "").toLowerCase();
  const isProvider = !roleStr || roleStr === "provider" || roleStr === "pro";
  const isLive = Boolean(token && isProvider) || crm.enabled;
  const email = session?.email || provider.email || activeUser?.email || "";
  const liveOnly = Boolean(session) || isLive;

  const [apiThreads, setApiThreads] = useState<ChatThread[]>([]);
  const [initialLoading, setInitialLoading] = useState(true);
  const inFlightRef = useRef(false);
  const queryRef = useRef({ pagedMode, pagedQ, pagedFilter, matchRequestId, matchEmail });
  useEffect(() => {
    queryRef.current = { pagedMode, pagedQ, pagedFilter, matchRequestId, matchEmail };
  }, [pagedMode, pagedQ, pagedFilter, matchRequestId, matchEmail]);
  const [paging, setPagingState] = useState<ChatPaging>(NO_PAGING);
  const pagingRef = useRef<ChatPaging>(NO_PAGING);
  const setPaging = useCallback((next: ChatPaging) => {
    pagingRef.current = next;
    setPagingState(next);
  }, []);
  /** Newest list request; an older response (e.g. a previous search) is ignored. */
  const seqRef = useRef(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const loadingMoreRef = useRef(false);

  const threads = useSyncExternalStore(
    subscribeChat,
    () => snapshotFor(email),
    () => EMPTY,
  );

  const fetchThreads = useCallback(
    async (options?: { silent?: boolean; force?: boolean }) => {
      if (!isLive || !isEnabled) return;
      const query = queryRef.current;
      const matched = Boolean(query.matchRequestId || query.matchEmail);
      const scoped = query.pagedMode || matched;
      // The unscoped list keeps its old one-at-a-time guard; scoped lists let the newest win.
      if (!scoped && inFlightRef.current) return;
      const seq = ++seqRef.current;
      inFlightRef.current = true;
      try {
        const [result, adminChat] = await Promise.all([
          scoped
            ? listProviderChatThreadsPage({
                page: 1,
                q: query.pagedMode ? query.pagedQ : "",
                filter: query.pagedMode ? query.pagedFilter : "all",
                requestId: query.matchRequestId || null,
                email: query.matchEmail || null,
                counts: query.pagedMode,
                silent: options?.silent ?? true,
              })
            : listProviderChatThreads({
                silent: options?.silent ?? true,
                force: options?.force ?? true,
              }).then((items) => ({ items, page: 1, total: items.length, hasMore: false, counts: null })),
          matched
            ? Promise.resolve(null)
            : fetchAdminDirectChatForPeer("provider", {
                silent: options?.silent ?? true,
              }).catch(() => null),
        ]);
        if (seq !== seqRef.current) return;
        const items = result.items;
        const withAdmin = adminChat
          ? [adminChat, ...items.filter((t) => t.id !== ADMIN_DIRECT_THREAD_ID)]
          : items;
        setApiThreads((prev) => mergeThreads(prev, withAdmin));
        if (query.pagedMode) {
          setPaging({
            page: 1,
            hasMore: result.hasMore,
            total: result.total,
            counts: result.counts ?? pagingRef.current.counts,
          });
        }
      } catch (err) {
        logError("Failed to load provider chats:", err);
      } finally {
        if (seq === seqRef.current) inFlightRef.current = false;
        setInitialLoading(false);
      }
    },
    [isLive, isEnabled, setPaging],
  );

  /** Paged mode: the next 10 threads (infinite scroll). */
  const loadMore = useCallback(async () => {
    const query = queryRef.current;
    if (!query.pagedMode || !isLive || !isEnabled) return;
    const current = pagingRef.current;
    if (!current.hasMore || loadingMoreRef.current) return;
    loadingMoreRef.current = true;
    setLoadingMore(true);
    const seq = seqRef.current;
    try {
      const result = await listProviderChatThreadsPage({
        page: current.page + 1,
        q: query.pagedQ,
        filter: query.pagedFilter,
      });
      if (seq !== seqRef.current) return; // a newer search / refresh replaced the list
      setApiThreads((prev) => mergeThreads(prev, result.items));
      setPaging({ ...current, page: result.page, hasMore: result.hasMore, total: result.total });
    } catch (err) {
      logError("Failed to load more chats:", err);
    } finally {
      loadingMoreRef.current = false;
      setLoadingMore(false);
    }
  }, [isLive, isEnabled, setPaging]);

  /** A conversation opened by link that isn't in the loaded pages. */
  const ensureThread = useCallback(
    async (threadId: string) => {
      if (!isLive || !threadId || threadId === ADMIN_DIRECT_THREAD_ID) return;
      try {
        const thread = await getProviderChatThread(threadId);
        if (thread) setApiThreads((prev) => mergeThreads(prev, [thread]));
      } catch {
        // Not this Pro's thread / deleted: the page shows "Select a conversation".
      }
    },
    [isLive],
  );

  // New search / tab / request: reload page 1 (the first load is done by the effect below).
  const lastQueryKey = useRef(queryKey);
  useEffect(() => {
    if (lastQueryKey.current === queryKey) return;
    lastQueryKey.current = queryKey;
    void fetchThreads({ silent: true, force: true });
  }, [queryKey, fetchThreads]);

  useEffect(() => {
    if (!isLive || !isEnabled) {
      if (auth.hydrated) {
        setInitialLoading(false);
      }
      return;
    }

    void fetchThreads({ silent: true, force: true });

    let debounceTimer = 0;
    const onRefresh = () => {
      window.clearTimeout(debounceTimer);
      debounceTimer = window.setTimeout(() => {
        void fetchThreads({ silent: true, force: true });
      }, 200);
    };

    const handleRealtime = (event: Event) => {
      const custom = event as CustomEvent<{ type?: string; payload?: any }>;
      const detail = custom?.detail;

      if (detail?.type === "CHAT_MESSAGE" && detail.payload?.threadId && detail.payload?.message) {
        const { threadId, message, thread } = detail.payload;
        setApiThreads((prev) => {
          const index = prev.findIndex((t) => t.id === threadId);
          if (index >= 0) {
            const current = prev[index];
            const msgId = message.id || message._id;
            if (msgId && current.messages.some((m) => (m.id || (m as any)._id) === msgId)) {
              return prev;
            }
            const normalizedMessage = {
              ...message,
              id: msgId || `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              at: message.at || message.createdAt || new Date().toISOString(),
            };
            const isViewing =
              providerActiveThreadIdRef.current === threadId;
            const updated: ChatThread = {
              ...current,
              messages: [...current.messages, normalizedMessage],
              updatedAt: normalizedMessage.at,
              unreadForProvider:
                message.from === "customer" && !isViewing
                  ? (current.unreadForProvider || 0) + 1
                  : isViewing
                    ? 0
                    : current.unreadForProvider,
            };
            const next = [...prev];
            next.splice(index, 1);
            return [updated, ...next];
          }
          if (thread) {
            const mapped = mapChatThread(thread);
            if (mapped) return [mapped, ...prev];
          }
          onRefresh();
          return prev;
        });
        return;
      }

      if (detail?.type === "CHAT_THREAD_UPDATED" && detail.payload?.id) {
        const mapped = mapChatThread(detail.payload);
        if (mapped) {
          setApiThreads((prev) => mergeThreads(prev, [mapped]));
          return;
        }
      }

      if (detail?.type === "CHAT_READ_RECEIPT" && detail.payload?.threadId) {
        const { threadId, readBy, unreadForProvider, unreadForCustomer } = detail.payload as {
          threadId: string;
          readBy?: string;
          unreadForProvider?: number;
          unreadForCustomer?: number;
        };
        setApiThreads((prev) =>
          prev.map((t) => {
            if (t.id !== threadId) return t;
            return {
              ...t,
              // If customer read, clear unreadForCustomer; if provider read, clear unreadForProvider
              unreadForCustomer:
                readBy === "customer"
                  ? (unreadForCustomer ?? 0)
                  : t.unreadForCustomer,
              unreadForProvider:
                readBy === "provider"
                  ? (unreadForProvider ?? 0)
                  : t.unreadForProvider,
              messages: t.messages.map((m) =>
                m.from !== readBy ? { ...m, isRead: true, status: "read" as const } : m
              ),
            };
          }),
        );
        return;
      }

      if (detail?.type === "DIRECT_CHAT_MESSAGE" && detail.payload) {
        const payload = detail.payload as {
          message?: Record<string, unknown>;
          chat?: unknown;
        };
        const mapped = payload.chat
          ? mapAdminDirectChat(payload.chat, "provider")
          : null;
        if (mapped) {
          setApiThreads((prev) => {
            const without = prev.filter((t) => t.id !== ADMIN_DIRECT_THREAD_ID);
            return [mapped, ...without];
          });
          // Mark read if Platform Support is actively open (URL or auto-select)
          if (typeof window !== "undefined") {
            const params = new URLSearchParams(window.location.search);
            const urlActive =
              params.get("direct") === "admin" ||
              params.get("thread") === ADMIN_DIRECT_THREAD_ID;
            // Also check path — provider messages page with admin-direct auto-selected
            const onMessages = window.location.pathname.includes("/messages");
            if (urlActive || (onMessages && params.get("thread") == null && params.get("direct") == null)) {
              // Only auto-mark when URL explicitly selects admin-direct;
              // auto-select without URL is handled by the messages-view mark-read effect.
              if (urlActive) {
                void markAdminDirectChatReadForPeer("provider").catch(() => undefined);
                setApiThreads((prev) =>
                  prev.map((t) =>
                    t.id === ADMIN_DIRECT_THREAD_ID
                      ? { ...t, unreadForProvider: 0 }
                      : t,
                  ),
                );
              }
            }
          }
          return;
        }
        onRefresh();
        return;
      }

      if (detail?.type === "DIRECT_CHAT_READ" && detail.payload) {
        const payload = detail.payload as {
          readBy?: string;
          unreadForAdmin?: number;
          unreadForPeer?: number;
        };
        setApiThreads((prev) =>
          prev.map((t) => {
            if (t.id !== ADMIN_DIRECT_THREAD_ID) return t;
            const readBy = payload?.readBy;
            if (readBy === "admin") {
              return {
                ...t,
                unreadForAdmin: payload.unreadForAdmin ?? 0,
                messages: t.messages.map((m) =>
                  m.from === "provider"
                    ? { ...m, isRead: true, status: "read" as const }
                    : m,
                ),
              };
            }
            if (readBy === "customer" || readBy === "provider") {
              return {
                ...t,
                unreadForProvider: payload.unreadForPeer ?? 0,
                messages: t.messages.map((m) =>
                  m.from === "admin"
                    ? { ...m, isRead: true, status: "read" as const }
                    : m,
                ),
              };
            }
            return { ...t, unreadForProvider: 0 };
          }),
        );
        return;
      }

      if (detail?.type === "INBOX_SUMMARY_INVALIDATE") {
        // Do not call onRefresh() here — INBOX_SUMMARY_INVALIDATE is emitted by
        // the backend after every chat message send, which would trigger a full
        // fetchThreads() GET call on every sent/received message. Thread state is
        // already kept in sync by the CHAT_MESSAGE and CHAT_THREAD_UPDATED handlers.
        return;
      }
    };

    // NOTE: Do NOT listen on CRM_API_EVENT (rs-crm-api) here.
    // That event fires on every CRM mutation (orders, estimates, vendors, etc.)
    // which would trigger a full fetchThreads() call on every unrelated action.
    // Chat thread state is maintained purely via the rs-realtime socket event bus.
    window.addEventListener("rs-realtime", handleRealtime);

    return () => {
      window.clearTimeout(debounceTimer);
      window.removeEventListener("rs-realtime", handleRealtime);
    };
  }, [isLive, auth.hydrated, fetchThreads]);

  useEffect(() => {
    if (crm.chats && crm.chats.length > 0) {
      setApiThreads((prev) => mergeThreads(prev, crm.chats));
      setInitialLoading(false);
    }
  }, [crm.chats]);

  const resolvedThreads = useMemo(() => {
    if (isLive) {
      if (apiThreads.length > 0) return apiThreads;
      if (crm.chats && crm.chats.length > 0) return crm.chats;
      return EMPTY;
    }
    return liveOnly ? EMPTY : threads;
  }, [isLive, crm.chats, apiThreads, liveOnly, threads]);

  const loading = useMemo(() => {
    if (resolvedThreads.length > 0) return false;
    if (isLive) {
      return initialLoading || inFlightRef.current;
    }
    return initialLoading;
  }, [resolvedThreads.length, isLive, initialLoading]);

  const unread = useMemo(
    () => resolvedThreads.reduce((sum, item) => sum + item.unreadForProvider, 0),
    [resolvedThreads],
  );

  const send = useCallback(
    async (threadId: string, from: ChatRole, text: string, attachments?: ChatAttachment[]) => {
      if (isLive) {
        if (from !== "provider") return;
        try {
          if (threadId === ADMIN_DIRECT_THREAD_ID) {
            const updated = await sendAdminDirectChatMessage(
              "provider",
              text,
              attachments || [],
            );
            if (updated) {
              setApiThreads((prev) => {
                const without = prev.filter((t) => t.id !== ADMIN_DIRECT_THREAD_ID);
                return [updated, ...without];
              });
            }
            return;
          }
          const updated = await sendProviderChatMessage(threadId, text, attachments);
          if (updated) {
            setApiThreads((prev) => {
              const idx = prev.findIndex((t) => t.id === threadId);
              if (idx >= 0) {
                const next = [...prev];
                // Only update metadata (updatedAt, unread counts) — the
                // socket's CHAT_MESSAGE event already appended the new message.
                // Merging the full updated thread here would cause duplicate
                // messages because the socket fires after the API responds.
                next[idx] = {
                  ...next[idx],
                  updatedAt: updated.updatedAt || new Date().toISOString(),
                  unreadForCustomer: updated.unreadForCustomer ?? next[idx].unreadForCustomer,
                  unreadForProvider: updated.unreadForProvider ?? next[idx].unreadForProvider,
                };
                return next;
              }
              return [updated, ...prev];
            });
          }
          // Do NOT call crm.refresh() here — the CHAT_MESSAGE socket event
          // already handles appending the message in real-time without an API call.
        } catch (err) {
          logError("Failed to send chat message:", err);
          throw err;
        }
        return;
      }
      return appendChatMessage({ providerEmail: email, threadId, from, text, attachments });
    },
    [isLive, email],
  );

  const markRead = useCallback(
    (threadId: string) => {
      if (isLive) {
        const emitCleared = (clearedUnread: number) => {
          if (typeof window === "undefined") return;
          // Defer so NavLinks / inbox listeners are not updated during MessagesView render.
          queueMicrotask(() => {
            window.dispatchEvent(
              new CustomEvent("rs-realtime", {
                detail: {
                  type: "CHAT_READ_RECEIPT",
                  payload: {
                    threadId,
                    readBy: "provider",
                    unreadForProvider: 0,
                    clearedUnread,
                  },
                },
              }),
            );
          });
        };

        if (threadId === ADMIN_DIRECT_THREAD_ID) {
          let clearedUnread = 0;
          setApiThreads((prev) => {
            const current = prev.find((t) => t.id === threadId);
            clearedUnread = current?.unreadForProvider || 0;
            return prev.map((t) =>
              t.id === threadId
                ? {
                    ...t,
                    unreadForProvider: 0,
                    messages: t.messages.map((m) =>
                      m.from === "admin"
                        ? { ...m, isRead: true, status: "read" as const }
                        : m,
                    ),
                  }
                : t,
            );
          });
          emitCleared(clearedUnread);
          void markAdminDirectChatReadForPeer("provider").catch(() => undefined);
          void markUnreadChatNotificationsReadForThread(threadId).then(() => {
            if (typeof window !== "undefined") {
              queueMicrotask(() => {
                window.dispatchEvent(
                  new CustomEvent("rs-realtime", {
                    detail: { type: "INBOX_SUMMARY_INVALIDATE" },
                  }),
                );
              });
            }
          });
          return;
        }

        let clearedUnread = 0;
        setApiThreads((prev) => {
          const current = prev.find((t) => t.id === threadId);
          clearedUnread = current?.unreadForProvider || 0;
          return prev.map((t) =>
            t.id === threadId
              ? {
                  ...t,
                  unreadForProvider: 0,
                  messages: t.messages.map((m) =>
                    m.from !== "provider"
                      ? { ...m, isRead: true, status: "read" as const }
                      : m,
                  ),
                }
              : t,
          );
        });
        emitCleared(clearedUnread);
        void markProviderChatRead(threadId)
          .then(() => undefined)
          .catch(() => undefined);
        void markUnreadChatNotificationsReadForThread(threadId).then(() => {
          if (typeof window !== "undefined") {
            queueMicrotask(() => {
              window.dispatchEvent(
                new CustomEvent("rs-realtime", {
                  detail: { type: "INBOX_SUMMARY_INVALIDATE" },
                }),
              );
            });
          }
        });
        return;
      }
      markChatRead(email, threadId, "provider");
    },
    [isLive, email],
  );

  return {
    email,
    threads: resolvedThreads,
    unread,
    send,
    markRead,
    loading,
    refresh: fetchThreads,
    loadMore,
    loadingMore,
    hasMore: paging.hasMore,
    total: paging.total,
    counts: paging.counts,
    ensureThread,
  };
}
