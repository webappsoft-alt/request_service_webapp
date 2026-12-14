"use client";

import { useCallback, useState } from "react";
import { toast } from "sonner";
import { extractErrorMessage } from "@/components/api/extractErrorMessage";
import { getCustomerHome, saveHomeSections, type CustomerHome, type HomeSection } from "@/lib/api/customer-portal";
import { readCached, useCachedResource, writeCached } from "@/lib/client-cache";

export const HOME_CACHE_KEY = "customer:home";

/**
 * My home data, cached (My home page and the Service history warranty panel share it, so the
 * second one opens at once). `saveSection` replaces one list on the server and keeps the read-only
 * pro data.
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

  return { home: data ?? null, error, saving, saveSection };
}
