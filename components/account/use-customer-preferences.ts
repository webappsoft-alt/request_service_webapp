"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { extractErrorMessage } from "@/components/api/extractErrorMessage";
import {
  getCustomerPreferences,
  saveCustomerPreferences,
  type ChannelChoice,
  type CustomerPreferences,
  type NotificationsUpdate,
  type PreferencesUpdate,
} from "@/lib/api/customer-portal";
import { readCached, revalidate, useCachedResource, writeCached } from "@/lib/client-cache";

const PREFS_KEY = "customer:preferences";

/** Preferences, cached (Settings, Billing and My home share them); `save` sends a partial update. */
export function useCustomerPreferences() {
  const { data, error } = useCachedResource<CustomerPreferences>(PREFS_KEY, getCustomerPreferences, { errorText: extractErrorMessage });
  const [saving, setSaving] = useState(false);
  async function save(update: PreferencesUpdate, message = "Saved") {
    setSaving(true);
    try {
      writeCached(PREFS_KEY, await saveCustomerPreferences(update));
      toast.success(message);
      return true;
    } catch (err) {
      toast.error(extractErrorMessage(err));
      return false;
    } finally {
      setSaving(false);
    }
  }
  return { prefs: data ?? null, error, saving, save };
}

/** Notification saves go out one after another, so the last answer is always the newest state. */
let queue: Promise<unknown> = Promise.resolve();
let waiting = 0;

/** Saved on another tab or device (socket). Ignored while this tab still has clicks to save. */
export function applyRemotePreferences(prefs: unknown) {
  if (!waiting && prefs && typeof prefs === "object" && "notifications" in prefs) writeCached(PREFS_KEY, prefs as CustomerPreferences);
}

function withChanges(prefs: CustomerPreferences, update: NotificationsUpdate): CustomerPreferences {
  const events: Record<string, ChannelChoice> = { ...prefs.notifications.events };
  for (const [key, choice] of Object.entries(update.events || {})) events[key] = { ...events[key], ...choice };
  return { ...prefs, notifications: { ...prefs.notifications, ...update, events } };
}

/** Notification choices: the box changes at once, the save runs behind it, a failed save goes back. */
export function useNotificationChoices() {
  const [status, setStatus] = useState<"idle" | "saving" | "saved">("idle");

  useEffect(() => {
    if (status !== "saved") return;
    const timer = window.setTimeout(() => setStatus("idle"), 2500);
    return () => window.clearTimeout(timer);
  }, [status]);

  function save(update: NotificationsUpdate) {
    const current = readCached<CustomerPreferences>(PREFS_KEY);
    if (current) writeCached(PREFS_KEY, withChanges(current, update));
    setStatus("saving");
    waiting += 1;
    queue = queue.then(async () => {
      try {
        const saved = await saveCustomerPreferences({ notifications: update });
        waiting -= 1;
        if (waiting) return;
        writeCached(PREFS_KEY, saved);
        setStatus("saved");
      } catch (err) {
        waiting -= 1;
        setStatus("idle");
        toast.error(extractErrorMessage(err));
        // Show what is really saved; without a connection, at least undo this click.
        if (!waiting) {
          if (current) writeCached(PREFS_KEY, current);
          await revalidate(PREFS_KEY, getCustomerPreferences);
        }
      }
    });
  }

  return { status, save };
}
