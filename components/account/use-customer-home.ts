"use client";

import { useCallback, useState } from "react";
import { toast } from "sonner";
import { extractErrorMessage } from "@/components/api/extractErrorMessage";
import { getCustomerHome, saveHomeSections, setHomeEntryHidden, type CustomerHome, type HomeSection } from "@/lib/api/customer-portal";
import { readCached, useCachedResource, writeCached } from "@/lib/client-cache";

export const HOME_CACHE_KEY = "customer:home";

/**
 * My home data, cached (My home page and the Service history warranty panel share it, so the
 * second one opens at once). `saveSection` replaces one of the customer's own lists on the server and
 * keeps the read-only pro data.
 */
export function useCustomerHome() {
  const { data, error } = useCachedResource<CustomerHome>(HOME_CACHE_KEY, getCustomerHome, { errorText: extractErrorMessage });
  const [saving, setSaving] = useState(false);

  const saveSection = useCallback(async <K extends HomeSection>(section: K, rows: CustomerHome[K], message = "Saved") => {
    setSaving(true);
    try {
      const next = await saveHomeSections({ [section]: rows } as Partial<Pick<CustomerHome, HomeSection>>);
      writeCached<CustomerHome>(HOME_CACHE_KEY, { ...next, pros: readCached<CustomerHome>(HOME_CACHE_KEY)?.pros });
      toast.success(message);
      return true;
    } catch (err) {
      toast.error(extractErrorMessage(err));
      return false;
    } finally {
      setSaving(false);
    }
  }, []);

  /** Hide or show a warranty / reminder a Pro added. */
  const setHidden = useCallback(async (id: string, hidden: boolean) => {
    setSaving(true);
    try {
      const entry = await setHomeEntryHidden(id, hidden);
      const home = readCached<CustomerHome>(HOME_CACHE_KEY);
      if (home) {
        const swap = <T extends { id: string }>(rows?: T[]) => rows?.map((row) => (row.id === id ? { ...row, hidden: entry.hidden } : row));
        writeCached<CustomerHome>(HOME_CACHE_KEY, { ...home, proWarranties: swap(home.proWarranties), proReminders: swap(home.proReminders) });
      }
      toast.success(entry.hidden ? "Hidden. You can show it again any time." : "Showing again");
      return true;
    } catch (err) {
      toast.error(extractErrorMessage(err));
      return false;
    } finally {
      setSaving(false);
    }
  }, []);

  return { home: data ?? null, error, saving, saveSection, setHidden };
}
