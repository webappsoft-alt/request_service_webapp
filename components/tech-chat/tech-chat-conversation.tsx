"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import axios from "axios";
import { toast } from "sonner";
import { extractErrorMessage } from "@/components/api/extractErrorMessage";
import { AlertCircle, ArrowLeft, ArrowUpRight, Briefcase, Check, CheckCheck, Clock3, FileText, Loader2, MessageSquare, SendHorizontal, ShieldCheck, Wallet } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { emitTechChatTyping, onSocketEvent } from "@/components/socket/socket-api";
import { rememberTechChatThread } from "@/components/tech-chat/use-tech-chat-unread";
import {
  getTechChat,
  markTechChatRead,
  sendTechChatMessage,
  techChatContextHref,
  techChatContextLabel,
  type TechChatMessage,
  type TechChatSide,
  type TechChatThreadDetail,
} from "@/lib/api/technician-chat-client";
import { cn } from "@/lib/utils";
import { ParticipantBadge } from "@/components/tech-chat/participant-badge";

/** Quick starters by record type — tap one to drop it in the message box. */
const SUGGESTIONS: Record<TechChatSide, Record<string, string[]>> = {
  technician: {
    job: [
      "On my way to the job site.",
      "I have arrived on site.",
      "Running late — new ETA in 15 minutes.",
      "I need extra materials for this job.",
      "The customer is not available.",
      "The job is complete.",
    ],
    estimate: [
      "On my way for the site visit.",
      "Site visit done — details added.",
      "Can you confirm the scope for this estimate?",
      "The customer has questions about pricing.",
      "I need to reschedule this visit.",
    ],
    payment: [
      "Can you check my hours for this job?",
      "When will this be paid?",
      "My pay amount looks incorrect.",
    ],
    general: ["Hi, I have a quick question.", "Can you call me when you are free?", "I am available for more work today."],
  },
  provider: {
    job: ["Thanks, got it.", "What is your ETA?", "Can you send a photo?", "Please call me when you can."],
    estimate: ["Thanks, got it.", "Please add photos to the visit.", "Please call me when you can."],
    payment: ["I will check and get back to you.", "Payment is on its way."],
    general: ["Thanks, got it.", "Please call me when you can."],
  },
};

function contextHeading(contextType: string | null | undefined) {
  return contextType === "job"
    ? "About this job"
    : contextType === "estimate"
      ? "About this estimate"
      : contextType === "payment"
        ? "About pay"
        : "General";
}

function initialsOf(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters = parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : (parts[0] ?? "?").slice(0, 2);
  return letters.toUpperCase();
}

/** A message shown before / without the server's copy (optimistic send). */
type LocalMessage = TechChatMessage & { pending?: boolean; failed?: boolean };

function timeLabel(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const today = new Date();
  const sameDay = date.toDateString() === today.toDateString();
  return sameDay
    ? date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })
    : date.toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

/**
 * One technician ↔ provider conversation. Works from either portal: `side` is
 * who is reading. Messages arrive over the socket; opening the thread marks
 * the other side's messages read (they see the double tick).
 */
export function TechChatConversation({
  side,
  threadId,
  initial,
  className,
  showHeader = true,
  onBack,
}: {
  side: TechChatSide;
  threadId: string;
  /** Thread already loaded by the caller (e.g. from `openTechChat`). */
  initial?: TechChatThreadDetail | null;
  className?: string;
  showHeader?: boolean;
  /** Phones (inbox): a back arrow in the header row instead of a separate "All conversations" bar. */
  onBack?: () => void;
}) {
  const [thread, setThread] = useState<TechChatThreadDetail | null>(initial && initial.id === threadId ? initial : null);
  const [loading, setLoading] = useState(!thread);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState("");
  const [otherTyping, setOtherTyping] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const typingSent = useRef(0);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const otherTypingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const markRead = useCallback(() => {
    void markTechChatRead(side, threadId).catch(() => {});
  }, [side, threadId]);

  useEffect(() => {
    // Callers mount one conversation per thread (keyed), so loading starts from the initial state.
    let cancelled = false;
    getTechChat(side, threadId)
      .then((data) => {
        if (cancelled) return;
        setThread(data);
        rememberTechChatThread(side, { ...data, unreadForProvider: side === "provider" ? 0 : data.unreadForProvider, unreadForTechnician: side === "technician" ? 0 : data.unreadForTechnician });
      })
      .catch(() => {
        if (!cancelled) setError("Could not load this conversation.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    markRead();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reload only when the thread changes
  }, [side, threadId]);

  useEffect(() => {
    const offMessage = onSocketEvent("techchat:message", (payload) => {
      if (payload?.threadId !== threadId || !payload.message) return;
      setThread((current) => {
        if (!current || current.messages.some((msg) => msg.id === payload.message.id)) return current;
        // Our own message echoed back before the POST answered: it replaces the pending bubble.
        const pendingIndex = current.messages.findIndex(
          (msg) => (msg as LocalMessage).pending && msg.from === payload.message.from && msg.text === payload.message.text,
        );
        const messages =
          pendingIndex >= 0
            ? current.messages.map((msg, index) => (index === pendingIndex ? payload.message : msg))
            : [...current.messages, payload.message];
        return { ...current, ...payload.thread, messages };
      });
      if (payload.message.from !== side) {
        setOtherTyping(false);
        markRead();
      }
    });
    // The other side's app just connected: our messages to them are delivered (✓ → ✓✓).
    const offDelivered = onSocketEvent("techchat:delivered", (payload) => {
      if (payload?.threadId !== threadId || payload.deliveredTo === side) return;
      setThread((current) =>
        current
          ? {
              ...current,
              messages: current.messages.map((msg) =>
                msg.from === side && !msg.deliveredAt && !(msg as LocalMessage).pending
                  ? { ...msg, deliveredAt: payload.deliveredAt }
                  : msg,
              ),
            }
          : current,
      );
    });
    const offRead = onSocketEvent("techchat:read", (payload) => {
      if (payload?.threadId !== threadId || payload.reader === side) return;
      setThread((current) =>
        current
          ? {
              ...current,
              messages: current.messages.map((msg) =>
                msg.from === side && !msg.isRead ? { ...msg, isRead: true, readAt: payload.readAt } : msg,
              ),
            }
          : current,
      );
    });
    const offTyping = onSocketEvent("techchat:typing", (payload) => {
      if (payload?.threadId !== threadId || payload.from === side) return;
      setOtherTyping(Boolean(payload.isTyping));
      if (otherTypingTimer.current) clearTimeout(otherTypingTimer.current);
      if (payload.isTyping) otherTypingTimer.current = setTimeout(() => setOtherTyping(false), 5000);
    });
    return () => {
      offMessage();
      offRead();
      offDelivered();
      offTyping();
    };
  }, [threadId, side, markRead]);

  useEffect(
    () => () => {
      if (typingTimer.current) clearTimeout(typingTimer.current);
      if (otherTypingTimer.current) clearTimeout(otherTypingTimer.current);
    },
    [],
  );

  const messageCount = thread?.messages.length ?? 0;
  useLayoutEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messageCount, otherTyping]);

  function pulseTyping() {
    const now = Date.now();
    if (now - typingSent.current > 2500) {
      typingSent.current = now;
      emitTechChatTyping(threadId, true);
    }
    if (typingTimer.current) clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => {
      typingSent.current = 0;
      emitTechChatTyping(threadId, false);
    }, 3000);
  }

  /**
   * Optimistic send: the bubble shows at once (clock icon) and the box clears, so several messages
   * can go out back-to-back; the POST /…/messages result (or its socket echo) swaps in the saved
   * message with the ✓ / ✓✓ ticks. A failed send stays as a red bubble — tap it to retry.
   * Previous: waited for the API before showing anything (draft kept, send button spinning).
   */
  async function send(retry?: LocalMessage) {
    const text = (retry?.text ?? draft).trim();
    if (!text) return;
    if (text.length > 5000) {
      toast.error("Message cannot exceed 5,000 characters.");
      return;
    }
    const tempId = retry?.id ?? `tmp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const optimistic: LocalMessage = {
      id: tempId,
      from: side,
      senderName: "",
      text,
      at: new Date().toISOString(),
      isRead: false,
      readAt: null,
      pending: true,
    };
    setError("");
    if (!retry) setDraft("");
    setThread((current) =>
      current
        ? {
            ...current,
            messages: retry
              ? current.messages.map((msg) => (msg.id === tempId ? optimistic : msg))
              : [...current.messages, optimistic],
          }
        : current,
    );
    if (typingTimer.current) clearTimeout(typingTimer.current);
    typingSent.current = 0;
    emitTechChatTyping(threadId, false);
    try {
      const result = await sendTechChatMessage(side, threadId, text);
      setThread((current) => {
        if (!current) return current;
        const echoed = current.messages.some((msg) => msg.id === result.message.id);
        const messages = echoed
          ? current.messages.filter((msg) => msg.id !== tempId)
          : current.messages.map((msg) => (msg.id === tempId ? result.message : msg));
        return { ...current, ...result.thread, messages };
      });
    } catch (err) {
      // A refusal with a reason (e.g. too long) is toasted once; the bubble still offers retry.
      if (axios.isAxiosError(err) && err.response && err.response.status < 500) toast.error(extractErrorMessage(err));
      setThread((current) =>
        current
          ? {
              ...current,
              messages: current.messages.map((msg) =>
                msg.id === tempId ? ({ ...msg, pending: false, failed: true } as LocalMessage) : msg,
              ),
            }
          : current,
      );
      setError("Message not sent. Tap it to try again.");
    }
  }

  const otherName =
    side === "technician"
      ? thread?.providerName || "Office"
      : thread?.technicianName || (thread?.participantType === "contractor" ? "Contractor" : "Technician");
  const otherAvatar = (side === "technician" ? thread?.providerAvatar : thread?.technicianAvatar) || "";
  const contextLink = thread ? techChatContextHref(thread, side) : null;
  const ContextIcon =
    thread?.contextType === "job"
      ? Briefcase
      : thread?.contextType === "estimate"
        ? FileText
        : thread?.contextType === "payment"
          ? Wallet
          : MessageSquare;

  return (
    <div className={cn("flex min-h-0 flex-col bg-white", className)}>
      {/* One app-style header: back · avatar · name + badge / "About … · record" (or typing…) · open record.
          Previous: a name bar plus a separate "About pay" context bar (and on phones an "All conversations" bar). */}
      {showHeader ? (
        <div className={cn("flex items-center gap-2.5 border-b border-input bg-white py-2 pr-3", onBack ? "pl-1 md:pl-4" : "pl-4")}>
          {onBack ? (
            <Button type="button" variant="ghost" size="icon" className="size-9 shrink-0 rounded-full md:hidden" aria-label="All conversations" onClick={onBack}>
              <ArrowLeft className="size-5" />
            </Button>
          ) : null}
          {/* Their profile photo, or the blue initials circle when they have none. */}
          <Avatar className="size-10 shrink-0">
            {otherAvatar ? <AvatarImage src={otherAvatar} alt="" className="object-cover" /> : null}
            <AvatarFallback className="bg-(--chat-accent) text-sm font-semibold text-white">{initialsOf(otherName)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <p className="flex min-w-0 items-center gap-1.5 text-[15px] leading-tight font-semibold text-foreground">
              <span className="truncate">{otherName}</span>
              {side === "provider" && thread ? <ParticipantBadge thread={thread} /> : null}
            </p>
            {otherTyping ? (
              <p className="mt-0.5 text-xs font-medium text-emerald-600">typing…</p>
            ) : thread ? (
              <p className="mt-0.5 flex min-w-0 items-center gap-1 text-xs text-muted-foreground" title={techChatContextLabel(thread)}>
                <ContextIcon className="size-3 shrink-0" aria-hidden />
                {/* The icon shows the kind (job / estimate / pay); the label names the record. */}
                <span className="truncate">{techChatContextLabel(thread)}</span>
              </p>
            ) : null}
          </div>
          {thread && contextLink ? (
            <Button asChild variant="outline" size="sm" className="h-8 shrink-0 gap-1 rounded-full px-2.5 text-xs">
              <Link href={contextLink.href} aria-label={contextLink.label} title={contextLink.label}>
                <span className="hidden sm:inline">{contextLink.label}</span>
                <span className="sm:hidden">Open</span>
                <ArrowUpRight className="size-3.5" aria-hidden />
              </Link>
            </Button>
          ) : null}
        </div>
      ) : null}

      {/* Embedded without a header (showHeader={false}): the context bar stays as before. */}
      {thread && !showHeader ? (
        <div className="flex items-center gap-2 border-b border-input bg-(color:--chat-accent-faint) px-3 py-2">
          <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-(color:--chat-accent)/10 text-(color:--chat-accent)">
            <ContextIcon className="size-3.5" aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
              {contextHeading(thread.contextType)}
            </span>
            <span className="block truncate text-xs font-semibold text-foreground" title={techChatContextLabel(thread)}>
              {techChatContextLabel(thread)}
            </span>
          </span>
          {contextLink ? (
            <Link
              href={contextLink.href}
              className="inline-flex shrink-0 items-center gap-1 rounded-md border border-(color:--chat-accent)/25 bg-white px-2 py-1 text-xs font-semibold text-(color:--chat-accent) hover:bg-(color:--chat-accent-soft)"
            >
              {contextLink.label}
              <ArrowUpRight className="size-3" aria-hidden />
            </Link>
          ) : null}
        </div>
      ) : null}

      <div ref={listRef} className="min-h-0 flex-1 space-y-2 overflow-y-auto bg-[#f6f8fb] px-3 py-3">
        {loading ? (
          <div className="flex h-full items-center justify-center text-muted-foreground">
            <Loader2 className="size-5 animate-spin" />
          </div>
        ) : !thread?.messages.length ? (
          <div className="space-y-3">
            <p className="text-center text-[11px] font-medium text-muted-foreground">New conversation</p>
            {/* Not stored — a friendly opener so the thread never starts blank. */}
            <div className="flex justify-start">
              <div className="max-w-[85%] rounded-2xl rounded-bl-sm border border-input bg-white px-3 py-2 text-sm shadow-xs">
                <p className="mb-0.5 text-[11px] font-semibold text-(color:--chat-accent)">{otherName}</p>
                <p>
                  {side === "technician"
                    ? `Hi! This chat is about ${thread ? techChatContextLabel(thread) : "your work"}. Send us a message and we will reply here — you will get a notification.`
                    : `Start the conversation with ${otherName} about ${thread ? techChatContextLabel(thread) : "this work"}. They see it instantly in their portal.`}
                </p>
              </div>
            </div>
          </div>
        ) : (
          thread.messages.map((msg) => (
            <Bubble key={msg.id} msg={msg} mine={msg.from === side} onRetry={(failed) => void send(failed)} />
          ))
        )}
        {otherTyping ? (
          <div className="flex items-center gap-1 px-1 text-xs text-muted-foreground" aria-live="polite">
            <span className="flex gap-0.5">
              <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground/60 [animation-delay:-0.2s]" />
              <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground/60 [animation-delay:-0.1s]" />
              <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground/60" />
            </span>
            {otherName} is typing
          </div>
        ) : null}
      </div>

      {thread ? (
        <div className="flex gap-1.5 overflow-x-auto border-t border-input bg-white px-2.5 pt-2 pb-0.5 [scrollbar-width:none]">
          {(SUGGESTIONS[side][thread.contextType] ?? SUGGESTIONS[side].general).map((text) => (
            <button
              key={text}
              type="button"
              onClick={() => {
                setDraft(text);
                inputRef.current?.focus();
              }}
              className="shrink-0 rounded-full border border-(color:--chat-accent)/20 bg-(color:--chat-accent-faint) px-3 py-1 text-xs font-medium text-(color:--chat-accent) transition-colors hover:border-(color:--chat-accent)/45 hover:bg-(color:--chat-accent-soft)"
            >
              {text}
            </button>
          ))}
        </div>
      ) : null}

      <form
        className={cn("flex items-end gap-2 bg-white px-2.5 pt-2 pb-[max(0.625rem,env(safe-area-inset-bottom))]", !thread && "border-t border-input")}
        onSubmit={(event) => {
          event.preventDefault();
          void send();
        }}
      >
        <div className="min-w-0 flex-1">
          <Textarea
            ref={inputRef}
            autoFocus
            value={draft}
            rows={1}
            maxLength={4000}
            placeholder={`Message ${otherName}…`}
            aria-label="Message"
            className="max-h-32 min-h-10 resize-none rounded-[1.25rem] border-input bg-[#f6f8fb] px-4 py-2.5 text-sm shadow-none focus-visible:bg-white"
            onChange={(event) => {
              setDraft(event.target.value);
              if (event.target.value.trim()) pulseTyping();
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                void send();
              }
            }}
          />
          {error ? <p className="mt-1 text-xs text-destructive">{error}</p> : null}
        </div>
        <Button type="submit" size="icon" className="size-10 shrink-0 rounded-full" disabled={!draft.trim()} aria-label="Send">
          <SendHorizontal />
        </Button>
      </form>
    </div>
  );
}

function Bubble({ msg, mine, onRetry }: { msg: LocalMessage; mine: boolean; onRetry: (msg: LocalMessage) => void }) {
  if (msg.from === "admin") {
    return (
      <div className="flex justify-start">
        <div className="max-w-[80%] rounded-2xl rounded-bl-sm border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-950 shadow-xs">
          <p className="mb-0.5 flex items-center gap-1 text-[11px] font-semibold text-amber-800">
            <ShieldCheck className="size-3.5" aria-hidden /> {msg.senderName || "Platform Support"}
          </p>
          <p className="whitespace-pre-wrap break-words">{msg.text}</p>
          <p className="mt-1 text-right text-[10px] text-amber-800/70">{timeLabel(msg.at)}</p>
        </div>
      </div>
    );
  }
  if (msg.failed) {
    return (
      <div className="flex flex-col items-end gap-0.5">
        <button
          type="button"
          onClick={() => onRetry(msg)}
          className="max-w-[85%] rounded-2xl rounded-br-sm border border-destructive/40 bg-destructive/5 px-3 py-2 text-left text-sm text-foreground sm:max-w-[80%]"
        >
          <p className="whitespace-pre-wrap break-words">{msg.text}</p>
        </button>
        <span className="flex items-center gap-1 text-[11px] font-medium text-destructive">
          <AlertCircle className="size-3.5" aria-hidden /> Not sent · Tap to retry
        </span>
      </div>
    );
  }
  return (
    <div className={cn("flex", mine ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "max-w-[85%] rounded-2xl px-3 py-2 text-sm shadow-xs transition-opacity sm:max-w-[80%]",
          mine ? "rounded-br-sm bg-(color:--chat-accent) text-white" : "rounded-bl-sm border border-input bg-white text-foreground",
          msg.pending && "opacity-80",
        )}
      >
        {!mine && msg.senderName ? (
          <p className="mb-0.5 text-[11px] font-semibold text-(color:--chat-accent)">{msg.senderName}</p>
        ) : null}
        <p className="whitespace-pre-wrap break-words">{msg.text}</p>
        <p
          className={cn(
            "mt-1 flex items-center justify-end gap-1 text-[10px]",
            mine ? "text-white/70" : "text-muted-foreground",
          )}
        >
          {timeLabel(msg.at)}
          {mine ? (
            msg.pending ? (
              <Clock3 className="size-3" aria-label="Sending" />
            ) : msg.isRead ? (
              // ✓✓ blue = seen · ✓✓ = delivered to their app · ✓ = sent (they're offline). Previous: ✓ until read.
              <CheckCheck className="size-3.5 text-sky-300" aria-label="Seen" />
            ) : msg.deliveredAt ? (
              <CheckCheck className="size-3.5" aria-label="Delivered" />
            ) : (
              <Check className="size-3.5" aria-label="Sent" />
            )
          ) : null}
        </p>
      </div>
    </div>
  );
}
