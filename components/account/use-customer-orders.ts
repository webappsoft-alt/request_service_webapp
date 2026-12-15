"use client";

import { useMemo, useState } from "react";
import { extractErrorMessage } from "@/components/api/extractErrorMessage";
import { useCachedResource } from "@/lib/client-cache";
import { fetchCustomerVisitPage, type CustomerVisitGroup, type CustomerVisitPage } from "@/store/ordersSlice";

export const PAGE_SIZE = 10;

/**
 * One page loaded from the server, cached per page (a revisit or going back a page is instant and
 * refreshes quietly). While the next page loads, the page already on screen stays (`loading` is
 * true so the list can dim) instead of a full spinner. `family` = what the list shows (tab /
 * filters); a different family never shows the old one's rows.
 */
export function useServerPage<T>(key: string, family: string, loader: () => Promise<T>) {
  const { data, error } = useCachedResource<T>(key, loader, { errorText: extractErrorMessage });
  const [last, setLast] = useState<{ family: string; data: T } | null>(null);
  if (data !== undefined && (last?.data !== data || last.family !== family)) setLast({ family, data });
  const shown = data !== undefined ? data : last && last.family === family ? last.data : undefined;
  return { data: shown ?? null, loading: data === undefined, error };
}

/** Appointments / Service history: one page of 10 visits per request (`GET /orders?group=`). */
export function useCustomerVisitPage(group: CustomerVisitGroup, page: number, filters: { category?: string; year?: string; search?: string } = {}) {
  const category = filters.category || "all";
  const year = filters.year || "all";
  const search = filters.search?.trim() || "";
  return useServerPage<CustomerVisitPage>(
    `customer:orders:${group}:${category}:${year}:${page}${search ? `:${search.toLowerCase()}` : ""}`,
    group,
    () => fetchCustomerVisitPage(group, { page, limit: PAGE_SIZE, category, year, search }),
  );
}

/** Client-side paging (10 per page) for lists that are already in memory (My home equipment, warranties). */
export function usePaged<T>(items: T[], pageSize = PAGE_SIZE) {
  const [page, setPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const current = Math.min(page, totalPages);
  const pageItems = useMemo(() => items.slice((current - 1) * pageSize, current * pageSize), [items, current, pageSize]);
  return { page: current, setPage, pageItems, total: items.length, pageSize, totalPages };
}
