"use client";

import { useState } from "react";
import { toast } from "sonner";
import { extractErrorMessage } from "@/components/api/extractErrorMessage";
import {
  getCustomerPreferences,
  saveCustomerPreferences,
  type CustomerPreferences,
  type PreferencesUpdate,
} from "@/lib/api/customer-portal";
import { useCachedResource, writeCached } from "@/lib/client-cache";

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
