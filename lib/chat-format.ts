export function formatThreadTime(value?: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (isNaN(date.getTime())) return "";

  const now = new Date();
  const isToday =
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear();

  if (isToday) {
    return new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      minute: "2-digit",
    }).format(date);
  }

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    date.getDate() === yesterday.getDate() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getFullYear() === yesterday.getFullYear();

  if (isYesterday) return "Yesterday";

  const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays < 7) {
    return new Intl.DateTimeFormat("en-US", { weekday: "short" }).format(date);
  }

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
  }).format(date);
}

export function formatDateDivider(value?: string | null): string {
  if (!value) return "Today";
  const date = new Date(value);
  if (isNaN(date.getTime())) return "Today";

  const now = new Date();
  const isToday =
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear();

  if (isToday) return "Today";

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    date.getDate() === yesterday.getDate() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getFullYear() === yesterday.getFullYear();

  if (isYesterday) return "Yesterday";

  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
    year: date.getFullYear() !== now.getFullYear() ? "numeric" : undefined,
  }).format(date);
}

export function formatClockTime(value?: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function getInitials(name?: string): string {
  if (!name || !name.trim()) return "CU";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/**
 * Initials avatars use ONE solid brand colour everywhere (client: clean SaaS look, no
 * random multi-colours). Previous palette, picked by a hash of the name:
 * bg-blue-600 / bg-emerald-600 / bg-violet-600 / bg-amber-600 / bg-rose-600 / bg-cyan-600 /
 * bg-indigo-600 / bg-teal-600 (all text-white).
 */
const AVATAR_COLORS = ["bg-primary text-primary-foreground"];

export function getAvatarColor(name?: string): string {
  if (!name) return AVATAR_COLORS[0];
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % AVATAR_COLORS.length;
  return AVATAR_COLORS[index];
}

type SortableThread = {
  updatedAt?: string;
  unreadForProvider?: number;
  unreadForCustomer?: number;
  messages?: { at?: string }[];
};

function threadActivityTime(thread: SortableThread): number {
  const at = thread.messages?.at(-1)?.at || thread.updatedAt;
  const time = at ? Date.parse(at) : NaN;
  return Number.isFinite(time) ? time : 0;
}

/**
 * Most recent conversation first (latest message, else updatedAt), like a phone inbox.
 * Unread only breaks ties; it no longer pins old threads above newer ones.
 * Stable for equal keys. (Name kept for existing callers.)
 */
export function compareChatThreadsByUnreadThenRecent<T extends SortableThread>(
  a: T,
  b: T,
  unreadOf: (thread: T) => number,
): number {
  const diff = threadActivityTime(b) - threadActivityTime(a);
  if (diff !== 0) return diff;
  return (unreadOf(b) > 0 ? 1 : 0) - (unreadOf(a) > 0 ? 1 : 0);
}

export function sortChatThreadsByUnreadThenRecent<T extends SortableThread>(threads: T[], unreadOf: (thread: T) => number): T[] {
  return [...threads].sort((a, b) =>
    compareChatThreadsByUnreadThenRecent(a, b, unreadOf),
  );
}
