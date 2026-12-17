"use client";

import axios from "axios";
import { useCallback, useRef, useState } from "react";
import { toast } from "sonner";
import { extractErrorMessage } from "@/components/api/extractErrorMessage";
import { assignHomeEntryProperty, getCustomerHome, saveHomeDelta, setHomeEntryHidden, type CustomerHome, type HomeSection } from "@/lib/api/customer-portal";
import { invalidateCached, readCached, useCachedResource, writeCached } from "@/lib/client-cache";
import { homeSectionDelta, newHomeRowId } from "@/lib/home-section-delta";

export const HOME_CACHE_KEY = "customer:home";

function latest(next: CustomerHome) {
  const cached = readCached<CustomerHome>(HOME_CACHE_KEY);
  if ((cached?.homeRevision ?? -1) > (next.homeRevision ?? 0)) return cached!;
  return { ...next, pros: next.pros ?? cached?.pros };
}
const loadHome = async () => latest(await getCustomerHome());
async function reloadOnConflict(err: unknown) {
  if (axios.isAxiosError(err) && err.response?.status === 409) {
    // Keep an open form's text; reopening it uses the winning row and its revision.
    await loadHome().then((home) => writeCached(HOME_CACHE_KEY, home)).catch(() => undefined);
  }
}

/** My home and Service history share the same data. An edit affects just the rows the user touched. */
export function useCustomerHome() {
  const { data, error } = useCachedResource<CustomerHome>(HOME_CACHE_KEY, loadHome, { errorText: extractErrorMessage });
  const [saving, setSaving] = useState(false);
  const pending = useRef<{ key: string; delta: ReturnType<typeof homeSectionDelta> } | null>(null);

  const saveSection = useCallback(async <K extends HomeSection>(section: K, rows: CustomerHome[K], message = "Saved", baseline?: CustomerHome[K]) => {
    setSaving(true);
    try {
      const original = baseline ?? data?.[section];
      if (!original) throw new Error("Wait for your home to load before saving.");
      const delta = homeSectionDelta(original, rows, () => "");
      const key = JSON.stringify([section, delta]);
      if (!delta.rows.length && !delta.base.length) return true;
      if (pending.current?.key !== key) {
        for (const row of delta.rows) if (!row._id) row._id = newHomeRowId();
        pending.current = { key, delta };
      }
      const next = await saveHomeDelta(section, pending.current.delta);
      pending.current = null;
      writeCached(HOME_CACHE_KEY, latest(next));
      toast.success(message);
      return true;
    } catch (err) {
      const text = extractErrorMessage(err);
      toast.error(text);
      await reloadOnConflict(err);
      if (/catalog|no longer available|retired/i.test(text)) invalidateCached("equipment-catalog");
      return false;
    } finally {
      setSaving(false);
    }
  }, [data]);

  const updateEntry = useCallback(async (id: string, change: { hidden: boolean } | { propertyId: string }) => {
    setSaving(true);
    try {
      const entry = "hidden" in change ? await setHomeEntryHidden(id, change.hidden) : await assignHomeEntryProperty(id, change.propertyId);
      const home = readCached<CustomerHome>(HOME_CACHE_KEY);
      if (home) {
        const swap = <T extends { id: string }>(rows?: T[]) => rows?.map((row) => row.id === id ? { ...row, hidden: entry.hidden, propertyId: entry.propertyId } : row);
        writeCached<CustomerHome>(HOME_CACHE_KEY, { ...home, proWarranties: swap(home.proWarranties), proReminders: swap(home.proReminders) });
      }
      toast.success("propertyId" in change ? "Assigned to the property" : entry.hidden ? "Hidden. You can show it again any time." : "Showing again");
      return true;
    } catch (err) {
      toast.error(extractErrorMessage(err));
      await reloadOnConflict(err);
      return false;
    } finally {
      setSaving(false);
    }
  }, []);

  const setHidden = useCallback((id: string, hidden: boolean) => updateEntry(id, { hidden }), [updateEntry]);
  const assignProperty = useCallback((id: string, propertyId: string) => updateEntry(id, { propertyId }), [updateEntry]);
  return { home: data ?? null, error, saving, saveSection, setHidden, assignProperty };
}
