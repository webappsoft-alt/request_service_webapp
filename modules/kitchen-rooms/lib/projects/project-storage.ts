"use client";

import { ProjectDesign } from "@/modules/kitchen-rooms/types/design";
import { ProjectApi, invalidateProjectsApiCache } from "@/modules/kitchen-rooms/lib/api/project-api";

export interface RecentProjectItem {
  id: string;
  title: string;
  client: string;
  type: string;
  category: "Kitchen" | "Bathroom";
  dimensions: string;
  summary: string;
  updatedAt: string;
  rawUpdatedAt: string;
  createdAt?: string;
  status?: string;
  itemsCount: number;
  revision: string;
  fullDesign?: ProjectDesign;
}

export function formatProjectTime(dateStr?: string): string {
  if (!dateStr) return "Just now";
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  if (isNaN(diffMs) || diffMs < 0) return "Just now";

  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHour = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHour / 24);

  if (diffMin < 2) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHour < 24) return `${diffHour}h ago`;
  if (diffDay === 1) return "Yesterday";
  if (diffDay < 7) return `${diffDay}d ago`;

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: date.getFullYear() !== now.getFullYear() ? "numeric" : undefined,
  });
}

const STORAGE_KEY = "rs_recent_projects";

// Check if an item is a dummy / starter project
function isDummyProject(id: string): boolean {
  return (
    id === "p1" ||
    id === "p2" ||
    id === "p3" ||
    id === "p4" ||
    id === "p5" ||
    id === "proj-1287" ||
    id === "proj-blank" ||
    id.startsWith("starter-")
  );
}

/**
 * Reads locally persisted recent projects from localStorage (strictly real user projects, no dummy projects)
 */
export function getStoredRecentProjects(): RecentProjectItem[] {
  if (typeof window === "undefined") return [];

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: RecentProjectItem[] = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return [];

    // Filter out any legacy dummy projects and reformat relative time
    const cleanProjects = parsed
      .filter((item) => item && item.id && !isDummyProject(item.id))
      .map((item) => ({
        ...item,
        updatedAt: formatProjectTime(item.rawUpdatedAt),
      }));

    return cleanProjects;
  } catch (err) {
    console.warn("Failed to parse stored projects:", err);
    return [];
  }
}

let combinedFetchInFlight: Promise<RecentProjectItem[]> | null = null;
let lastCombinedTime = 0;
let cachedCombined: RecentProjectItem[] | null = null;

export function invalidateRecentProjectsCache() {
  cachedCombined = null;
  lastCombinedTime = 0;
  combinedFetchInFlight = null;
  invalidateProjectsApiCache();
}

/**
 * Saves or updates a project in the recent projects list
 */
export function saveProjectToRecent(project: ProjectDesign): void {
  if (typeof window === "undefined" || !project || !project.id || isDummyProject(project.id)) {
    return;
  }

  try {
    const existing = getStoredRecentProjects();
    const w = project.dimensions?.widthInches || 168;
    const l = project.dimensions?.lengthInches || 144;
    const h = project.dimensions?.heightInches || 108;
    const isBath =
      project.roomType?.includes("bath") ||
      project.name?.toLowerCase().includes("bath");

    const nowIso = new Date().toISOString();

    const summaryItem: RecentProjectItem = {
      id: project.id,
      title: project.name || "Custom Room Project",
      client: project.clientName || "Valued Client",
      type: isBath ? "Bathroom Design" : "Kitchen Design",
      category: isBath ? "Bathroom" : "Kitchen",
      dimensions: `${Math.round(w / 12)}' 0" × ${Math.round(l / 12)}' 0" • ${Math.round(h / 12)}' Ceiling`,
      summary: `${project.objects?.length || 0} placed items • ${Math.round(w)}″ × ${Math.round(l)}″`,
      updatedAt: "Just now",
      rawUpdatedAt: project.updatedAt || nowIso,
      createdAt: project.createdAt || nowIso,
      status: project.status || "draft",
      itemsCount: project.objects?.length || 0,
      revision: `Rev ${project.revision || 1}.0`,
      fullDesign: project,
    };

    // Filter out previous version of this project and dummy items
    const filtered = existing.filter((p) => p.id !== project.id && !isDummyProject(p.id));
    const updated = [summaryItem, ...filtered].slice(0, 30);

    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    invalidateRecentProjectsCache();
    window.dispatchEvent(new Event("rs_projects_updated"));
  } catch (err) {
    console.warn("Failed to save project to recent:", err);
  }
}

/**
 * Fetches projects from backend DB and merges with locally stored projects.
 * Deduplicates in-flight calls and caches for 3s to prevent double API hits.
 */
export async function fetchCombinedRecentProjects(forceRefresh = false): Promise<RecentProjectItem[]> {
  const now = Date.now();
  if (!forceRefresh && cachedCombined && now - lastCombinedTime < 3000) {
    return cachedCombined;
  }

  if (combinedFetchInFlight) {
    return combinedFetchInFlight;
  }

  combinedFetchInFlight = (async () => {
    const localProjects = getStoredRecentProjects();

    try {
      const res = await ProjectApi.getAllProjects(forceRefresh);
      if (!res?.success || !Array.isArray(res.data)) {
        cachedCombined = localProjects;
        lastCombinedTime = Date.now();
        return localProjects;
      }

      const localMap = new Map<string, RecentProjectItem>();
      localProjects.forEach((p) => localMap.set(p.id, p));

      const dbItems: RecentProjectItem[] = res.data
        .filter((p: any) => p && p.id && !isDummyProject(p.id))
        .map((p: any) => {
          const room = p.rooms?.[0];
          const w = room?.widthInches || 168;
          const l = room?.lengthInches || 144;
          const h = room?.heightInches || 108;
          const isBath = p.roomType === "bathroom";
          const existingLocal = localMap.get(p.id);

          return {
            id: p.id,
            title: p.title || existingLocal?.title || "Custom Room Project",
            client: p.clientName || existingLocal?.client || "Valued Client",
            type: isBath ? "Bathroom Design" : "Kitchen Design",
            category: isBath ? "Bathroom" : "Kitchen",
            dimensions: `${Math.round(w / 12)}' 0" × ${Math.round(l / 12)}' 0" • ${Math.round(h / 12)}' Ceiling`,
            summary: existingLocal?.summary || `${room?.version ? `Revision ${room.version}` : "Active Draft"}`,
            updatedAt: formatProjectTime(p.updatedAt),
            rawUpdatedAt: p.updatedAt,
            createdAt: p.createdAt || p.updatedAt,
            status: p.status || "draft",
            itemsCount: existingLocal?.itemsCount ?? (Array.isArray(room?.objectsJson) ? room.objectsJson.length : 0),
            revision: `Rev ${room?.version || 1}.0`,
            fullDesign: existingLocal?.fullDesign,
          };
        });

      // Merge DB projects with local-only drafts
      const mergedMap = new Map<string, RecentProjectItem>();
      dbItems.forEach((item) => mergedMap.set(item.id, item));
      localProjects.forEach((item) => {
        if (!mergedMap.has(item.id) && !isDummyProject(item.id)) {
          mergedMap.set(item.id, item);
        }
      });

      const merged = Array.from(mergedMap.values()).sort((a, b) => {
        const timeA = new Date(a.rawUpdatedAt).getTime() || 0;
        const timeB = new Date(b.rawUpdatedAt).getTime() || 0;
        return timeB - timeA;
      });

      if (typeof window !== "undefined") {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
      }

      cachedCombined = merged;
      lastCombinedTime = Date.now();
      return merged;
    } catch (err) {
      console.warn("Backend getAllProjects unavailable, using local recent projects:", err);
      cachedCombined = localProjects;
      lastCombinedTime = Date.now();
      return localProjects;
    } finally {
      combinedFetchInFlight = null;
    }
  })();

  return combinedFetchInFlight;
}

/**
 * Deletes a project from local storage and backend DB
 */
export async function deleteRecentProject(id: string): Promise<RecentProjectItem[]> {
  const current = getStoredRecentProjects();
  const updated = current.filter((p) => p.id !== id);

  if (typeof window !== "undefined") {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));

    // Clear active project cache if it was the currently loaded project
    try {
      const activeRaw = localStorage.getItem("rs_kitchen_project");
      if (activeRaw) {
        const activeParsed = JSON.parse(activeRaw);
        if (activeParsed?.id === id) {
          localStorage.removeItem("rs_kitchen_project");
        }
      }
    } catch (e) {
      // Ignored
    }

    invalidateRecentProjectsCache();
    window.dispatchEvent(new Event("rs_projects_updated"));
  }

  // Delete on backend
  if (!isDummyProject(id)) {
    try {
      await ProjectApi.deleteProject(id);
    } catch (e) {
      console.warn("Backend deleteProject error:", e);
    }
  }

  return updated;
}
