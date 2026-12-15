import { kitchenApiUrl } from "@/modules/kitchen-rooms/lib/kitchen-paths";
import type { ParametricObjectSpec } from "@/modules/kitchen-rooms/lib/3d/parametric/spec";
import type { CeilingSpec, DoorSpec } from "@/modules/kitchen-rooms/lib/3d/parametric/architectural-spec";
import type { CabinetSpec } from "@/modules/kitchen-rooms/lib/3d/parametric/cabinet-spec";
import type { ApplianceSpec } from "@/modules/kitchen-rooms/lib/3d/parametric/appliance-spec";
import type { WindowSpec } from "@/modules/kitchen-rooms/lib/3d/parametric/window-spec";

export const PROJECT_ASSETS_UPDATED_EVENT =
  "kitchen-rooms:project-assets-updated";

export interface ProjectGeneratedAssetDto {
  id: string;
  projectId: string;
  imageUrl: string;
  imageStoragePath: string;
  storagePath?: string;
  itemType: string;
  title: string;
  prompt: string;
  roomType: string;
  isEdit: boolean;
  createdAt: string;
  objectSpec?: ParametricObjectSpec | null;
  objectSpecNote?: string | null;
  ceilingSpec?: CeilingSpec | null;
  doorSpec?: DoorSpec | null;
  windowSpec?: WindowSpec | null;
  cabinetSpec?: CabinetSpec | null;
  archSpecNote?: string | null;
  applianceSpec?: ApplianceSpec | null;
  applianceSpecNote?: string | null;
}

export function notifyProjectAssetsUpdated(projectId: string): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent(PROJECT_ASSETS_UPDATED_EVENT, {
        detail: { projectId },
      }),
    );
  }
}
export interface ProjectDto {
  id: string;
  title: string;
  clientName?: string | null;
  clientEmail?: string | null;
  clientPhone?: string | null;
  roomType: string;
  status: string;
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SaveRoomPayload {
  widthInches: number;
  lengthInches: number;
  heightInches: number;
  theme?: string;
  materialsJson?: any;
  objectsJson: any[];
  wallsJson?: any;
  validationSummary?: any;
}

export interface RecordMessagePayload {
  sessionId: string;
  role: "user" | "assistant" | "system" | "tool";
  content: string;
  isVoiceMessage?: boolean;
  toolName?: string;
  toolArguments?: any;
  toolResult?: any;
}

export interface ProjectConversationMessage {
  id: string;
  projectId: string;
  sessionId: string;
  role: "user" | "assistant" | "system" | "tool";
  content: string;
  isVoiceMessage?: boolean;
  toolName?: string | null;
  createdAt: string;
}

interface ProjectConversationResponse {
  success: boolean;
  message: string;
  data?: {
    projectId: string;
    count: number;
    messages: ProjectConversationMessage[];
  };
}

interface ProjectConversationCacheEntry {
  response: ProjectConversationResponse;
  limit: number;
}

const projectConversationCache = new Map<string, ProjectConversationCacheEntry>();
const projectConversationRequests = new Map<
  string,
  { limit: number; promise: Promise<ProjectConversationResponse> }
>();
const pendingConversationMessages = new Map<
  string,
  ProjectConversationMessage[]
>();

function withConversationMessages(
  response: ProjectConversationResponse,
  messages: ProjectConversationMessage[],
): ProjectConversationResponse {
  if (!response.data) return response;
  return {
    ...response,
    data: {
      ...response.data,
      count: messages.length,
      messages,
    },
  };
}

function limitConversationResponse(
  response: ProjectConversationResponse,
  limit: number,
): ProjectConversationResponse {
  if (!response.data) return response;
  return withConversationMessages(
    response,
    response.data.messages.slice(-limit),
  );
}

function mergeConversationMessages(
  messages: ProjectConversationMessage[],
  additions: ProjectConversationMessage[],
  limit: number,
): ProjectConversationMessage[] {
  const uniqueMessages = new Map<string, ProjectConversationMessage>();
  for (const message of [...messages, ...additions]) {
    uniqueMessages.set(message.id, message);
  }
  return [...uniqueMessages.values()]
    .sort(
      (left, right) =>
        new Date(left.createdAt).getTime() - new Date(right.createdAt).getTime(),
    )
    .slice(-limit);
}

function cacheRecordedConversationMessage(
  projectId: string,
  message: ProjectConversationMessage,
): void {
  const cached = projectConversationCache.get(projectId);
  if (cached?.response.data) {
    cached.response = withConversationMessages(
      cached.response,
      mergeConversationMessages(
        cached.response.data.messages,
        [message],
        cached.limit,
      ),
    );
  }

  if (projectConversationRequests.has(projectId)) {
    const pending = pendingConversationMessages.get(projectId) || [];
    pendingConversationMessages.set(projectId, [...pending, message]);
  }
}

let getAllProjectsInFlight: Promise<any> | null = null;
let getAllProjectsLastTime = 0;
let getAllProjectsCache: any = null;

export function invalidateProjectsApiCache() {
  getAllProjectsCache = null;
  getAllProjectsLastTime = 0;
  getAllProjectsInFlight = null;
}

/**
 * Client-side API integration communicating with the Next.js backend
 */
export const ProjectApi = {
  // Fetch all projects (with deduplication so concurrent or StrictMode calls hit the server only once)
  async getAllProjects(forceRefresh = false) {
    const now = Date.now();
    if (!forceRefresh && getAllProjectsCache && now - getAllProjectsLastTime < 3000) {
      return getAllProjectsCache;
    }

    if (getAllProjectsInFlight) {
      return getAllProjectsInFlight;
    }

    getAllProjectsInFlight = fetch(kitchenApiUrl("/projects"))
      .then((res) => res.json())
      .then((data) => {
        getAllProjectsCache = data;
        getAllProjectsLastTime = Date.now();
        getAllProjectsInFlight = null;
        return data;
      })
      .catch((err) => {
        getAllProjectsInFlight = null;
        throw err;
      });

    return getAllProjectsInFlight;
  },

  // Create a new project
  async createProject(data: {
    title: string;
    clientName?: string;
    clientEmail?: string;
    roomType?: "kitchen" | "bathroom";
    widthInches?: number;
    lengthInches?: number;
    heightInches?: number;
    objectsJson?: any[];
    materialsJson?: any;
    wallsJson?: any;
    theme?: string;
  }) {
    invalidateProjectsApiCache();
    const res = await fetch(kitchenApiUrl("/projects"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    return res.json();
  },

  // Get project by ID (includes room layout and recent sessions)
  async getProjectById(projectId: string) {
    const res = await fetch(kitchenApiUrl(`/projects/${projectId}`));
    return res.json();
  },

  async getProjectAssets(projectId: string): Promise<ProjectGeneratedAssetDto[]> {
    const res = await fetch(kitchenApiUrl(`/projects/${projectId}/assets`));
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !Array.isArray(data?.data?.assets)) {
      throw new Error(
        typeof data?.message === "string"
          ? data.message
          : `Could not load project assets (HTTP ${res.status}).`,
      );
    }
    return data.data.assets.map((asset: Record<string, unknown>) => {
      const storagePath =
        typeof asset.storagePath === "string" ? asset.storagePath : "";
      return {
        ...asset,
        imageStoragePath:
          typeof asset.imageStoragePath === "string"
            ? asset.imageStoragePath
            : storagePath,
      };
    }) as ProjectGeneratedAssetDto[];
  },

  async deleteProjectAsset(projectId: string, assetId: string) {
    const res = await fetch(
      kitchenApiUrl(`/projects/${projectId}/assets/${assetId}`),
      { method: "DELETE" },
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(
        typeof data?.message === "string"
          ? data.message
          : `Could not remove project asset (HTTP ${res.status}).`,
      );
    }
    notifyProjectAssetsUpdated(projectId);
    return data;
  },

  // Update project metadata (title, client info, status, notes)
  async updateProject(
    projectId: string,
    data: {
      title?: string;
      clientName?: string;
      clientEmail?: string;
      clientPhone?: string;
      status?: "active" | "archived" | "completed";
      notes?: string;
    }
  ) {
    invalidateProjectsApiCache();
    const res = await fetch(kitchenApiUrl(`/projects/${projectId}`), {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    return res.json();
  },

  // Delete project by ID
  async deleteProject(projectId: string) {
    invalidateProjectsApiCache();
    const res = await fetch(kitchenApiUrl(`/projects/${projectId}`), {
      method: "DELETE",
    });
    return res.json();
  },

  // Save 2D canvas room layout
  async saveRoomDesign(projectId: string, payload: SaveRoomPayload) {
    const res = await fetch(kitchenApiUrl(`/projects/${projectId}/room`), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return res.json();
  },

  // Fetch 2D canvas room layout
  async getRoomDesign(projectId: string) {
    const res = await fetch(kitchenApiUrl(`/projects/${projectId}/room`));
    return res.json();
  },

  // Initialize WebRTC voice session scoped strictly to this project
  async initializeVoiceSession(projectId: string) {
    const res = await fetch(kitchenApiUrl(`/projects/${projectId}/voice-session`), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
    });
    return res.json();
  },

  // Record a chat message or tool turn in the project history
  async recordMessageTurn(projectId: string, payload: RecordMessagePayload) {
    const res = await fetch(kitchenApiUrl(`/projects/${projectId}/messages`), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (res.ok && data?.data?.id) {
      cacheRecordedConversationMessage(projectId, data.data);
    }
    return data;
  },

  getCachedProjectConversation(projectId: string, limit = 100) {
    const cached = projectConversationCache.get(projectId);
    if (!cached) return null;
    return limitConversationResponse(cached.response, limit);
  },

  // Fetch and cache the latest project conversation history
  async getProjectConversation(projectId: string, limit = 50) {
    const safeLimit = Math.max(1, Math.min(Math.floor(limit), 100));
    const cached = projectConversationCache.get(projectId);
    if (cached && cached.limit >= safeLimit) {
      return limitConversationResponse(cached.response, safeLimit);
    }

    const inFlight = projectConversationRequests.get(projectId);
    if (inFlight && inFlight.limit >= safeLimit) {
      return limitConversationResponse(await inFlight.promise, safeLimit);
    }

    const promise = fetch(
      kitchenApiUrl(`/projects/${projectId}/messages?limit=${safeLimit}`),
    )
      .then(async (res) => {
        if (!res.ok) {
          throw new Error(
            `Failed to fetch project conversation (${res.status})`,
          );
        }
        const response =
          (await res.json()) as ProjectConversationResponse;
        if (!response.success || !response.data?.messages) {
          throw new Error(
            response.message || "Project conversation response was invalid",
          );
        }

        const pending = pendingConversationMessages.get(projectId) || [];
        if (pending.length > 0) {
          response.data.messages = mergeConversationMessages(
            response.data.messages,
            pending,
            safeLimit,
          );
          response.data.count = response.data.messages.length;
          pendingConversationMessages.delete(projectId);
        }

        const latestCache = projectConversationCache.get(projectId);
        if (latestCache?.response.data) {
          const mergedMessages = mergeConversationMessages(
            latestCache.response.data.messages,
            response.data.messages,
            Math.max(latestCache.limit, safeLimit),
          );
          latestCache.response = withConversationMessages(
            latestCache.response,
            mergedMessages,
          );
          latestCache.limit = Math.max(latestCache.limit, safeLimit);
          return latestCache.response;
        }

        projectConversationCache.set(projectId, {
          response,
          limit: safeLimit,
        });
        return response;
      })
      .finally(() => {
        if (projectConversationRequests.get(projectId)?.promise === promise) {
          projectConversationRequests.delete(projectId);
        }
      });

    projectConversationRequests.set(projectId, {
      limit: safeLimit,
      promise,
    });
    return limitConversationResponse(await promise, safeLimit);
  },

  // Save estimate and BOM
  async saveEstimate(projectId: string, payload: any) {
    const res = await fetch(kitchenApiUrl(`/projects/${projectId}/estimates`), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return res.json();
  },

  // Fetch sanitized project review by public client share token
  async getSharedReview(token: string) {
    const res = await fetch(kitchenApiUrl(`/share/${encodeURIComponent(token)}`));
    return res.json();
  },

  // Submit client approval, e-signature, change request, or CO decision on public share link
  async submitSharedReview(token: string, payload: Record<string, any>) {
    const res = await fetch(kitchenApiUrl(`/share/${encodeURIComponent(token)}`), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return res.json();
  },
};

