import type { CustomCeilingBlueprint } from "@/modules/kitchen-rooms/lib/3d/custom-surface-model";
import type { ParametricObjectSpec } from "@/modules/kitchen-rooms/lib/3d/parametric/spec";
import type { CeilingSpec, DoorSpec } from "@/modules/kitchen-rooms/lib/3d/parametric/architectural-spec";
import type { CabinetSpec } from "@/modules/kitchen-rooms/lib/3d/parametric/cabinet-spec";
import type { ApplianceSpec } from "@/modules/kitchen-rooms/lib/3d/parametric/appliance-spec";
import type { WindowSpec } from "@/modules/kitchen-rooms/lib/3d/parametric/window-spec";

export interface StoredProjectMaterial {
  id: string;
  /** User uploads retain a File; AI-generated assets reference Firebase instead. */
  file?: File;
  imageUrl?: string;
  imageStoragePath?: string;
  itemType: string;
  typeKey: string;
  notes: string;
  selected: boolean;
  applied?: boolean;
  aiEnhanced?: boolean;
  modelSpec?: CustomCeilingBlueprint;
  /** Three.js object spec for AI-generated objects. */
  objectSpec?: ParametricObjectSpec;
  /** Ceiling / door design for AI ceilings and doors (built as real geometry). */
  ceilingSpec?: CeilingSpec;
  doorSpec?: DoorSpec;
  windowSpec?: WindowSpec;
  cabinetSpec?: CabinetSpec;
  /** Catalog appliance styled to match an AI appliance image. */
  applianceSpec?: ApplianceSpec;
  /** "ai_generated" for images created by Luma; absent for older user uploads. */
  source?: "ai_generated" | "user_upload";
  createdAt?: string;
}

export interface StoredGeneratedPreview {
  id: string;
  /** Temporary data URL while generating; persisted Firebase URL after save. */
  imageDataUrl: string;
  imageUrl?: string;
  imageStoragePath?: string;
  viewMode: string;
  notes: string;
  itemTypes: string[];
  uploadIds: string[];
  createdAt: string;
  title?: string;
  prompt?: string;
  isEdit?: boolean;
  savedUploadId?: string;
  appliedTarget?: string;
  assistantText?: string;
  objectSpec?: ParametricObjectSpec;
  objectSpecNote?: string;
  ceilingSpec?: CeilingSpec;
  doorSpec?: DoorSpec;
  windowSpec?: WindowSpec;
  cabinetSpec?: CabinetSpec;
  archSpecNote?: string;
  applianceSpec?: ApplianceSpec;
  applianceSpecNote?: string;
}

export interface ProjectDesignBundle {
  projectId: string;
  uploads: StoredProjectMaterial[];
  generatedPreviews: StoredGeneratedPreview[];
  updatedAt?: string;
}

const DATABASE_NAME = "kitchen-rooms-project-materials";
const STORE_NAME = "project-uploads";
export const PROJECT_MATERIALS_UPDATED_EVENT =
  "kitchen-rooms:project-materials-updated";

function dispatchMaterialsUpdated(projectId: string) {
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent(PROJECT_MATERIALS_UPDATED_EVENT, {
        detail: { projectId },
      }),
    );
  }
}

function openProjectMaterialsDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") {
    return Promise.reject(
      new Error("Project uploads require browser storage support."),
    );
  }

  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) {
        request.result.createObjectStore(STORE_NAME, { keyPath: "projectId" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(
        request.error || new Error("Could not open project upload storage."),
      );
    request.onblocked = () =>
      reject(new Error("Project upload storage is currently blocked."));
  });
}

export async function loadProjectDesignBundle(
  projectId: string,
): Promise<ProjectDesignBundle> {
  const database = await openProjectMaterialsDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, "readonly");
    const request = transaction.objectStore(STORE_NAME).get(projectId);
    request.onsuccess = () => {
      const record = request.result as Partial<ProjectDesignBundle> | undefined;
      database.close();
      resolve({
        projectId,
        uploads: Array.isArray(record?.uploads) ? record.uploads : [],
        generatedPreviews: Array.isArray(record?.generatedPreviews)
          ? record.generatedPreviews
          : [],
        updatedAt: record?.updatedAt,
      });
    };
    request.onerror = () => {
      database.close();
      reject(request.error || new Error("Could not load project uploads."));
    };
    transaction.onabort = () => {
      database.close();
      reject(transaction.error || new Error("Could not load project uploads."));
    };
  });
}

export async function loadAllProjectDesignBundles(): Promise<
  ProjectDesignBundle[]
> {
  if (typeof indexedDB === "undefined") return [];
  const database = await openProjectMaterialsDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, "readonly");
    const request = transaction.objectStore(STORE_NAME).getAll();
    request.onsuccess = () => {
      const records = (request.result || []) as Array<Partial<ProjectDesignBundle>>;
      database.close();
      resolve(
        records
          .filter((r) => r && typeof r.projectId === "string")
          .map((r) => ({
            projectId: r.projectId as string,
            uploads: Array.isArray(r.uploads) ? r.uploads : [],
            generatedPreviews: Array.isArray(r.generatedPreviews)
              ? r.generatedPreviews
              : [],
            updatedAt: r.updatedAt,
          })),
      );
    };
    request.onerror = () => {
      database.close();
      reject(
        request.error || new Error("Could not load saved project designs."),
      );
    };
    transaction.onabort = () => {
      database.close();
      reject(
        transaction.error || new Error("Could not load saved project designs."),
      );
    };
  });
}

export async function loadProjectMaterials(
  projectId: string,
): Promise<StoredProjectMaterial[]> {
  const bundle = await loadProjectDesignBundle(projectId);
  return bundle.uploads;
}

export async function saveProjectMaterials(
  projectId: string,
  uploads: StoredProjectMaterial[],
): Promise<void> {
  const storedUploads = uploads.map((upload) =>
    upload.source === "ai_generated" && upload.imageUrl
      ? { ...upload, file: undefined }
      : upload,
  );
  const existing = await loadProjectDesignBundle(projectId).catch(() => ({
    projectId,
    uploads: [],
    generatedPreviews: [],
  }));

  const database = await openProjectMaterialsDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, "readwrite");
    const payload: ProjectDesignBundle = {
      projectId,
      uploads: storedUploads,
      generatedPreviews: existing.generatedPreviews || [],
      updatedAt: new Date().toISOString(),
    };
    transaction.objectStore(STORE_NAME).put(payload);
    transaction.oncomplete = () => {
      database.close();
      dispatchMaterialsUpdated(projectId);
      resolve();
    };
    transaction.onerror = () => {
      database.close();
      reject(transaction.error || new Error("Could not save project uploads."));
    };
    transaction.onabort = () => {
      database.close();
      reject(transaction.error || new Error("Could not save project uploads."));
    };
  });
}

const inMemoryChatPreviews = new Map<string, StoredGeneratedPreview[]>();

function mergePreviewLists(
  primary: StoredGeneratedPreview[],
  secondary: StoredGeneratedPreview[],
  limit: number,
): StoredGeneratedPreview[] {
  const byId = new Map<string, StoredGeneratedPreview>();
  for (const item of [...primary, ...secondary]) {
    if (!item?.id) continue;
    const prev = byId.get(item.id);
    byId.set(item.id, prev ? { ...prev, ...item } : item);
  }
  return Array.from(byId.values()).slice(0, limit);
}

export function getCachedProjectChatImages(
  projectId: string,
): StoredGeneratedPreview[] {
  return [...(inMemoryChatPreviews.get(projectId) || [])].sort((a, b) =>
    (a.createdAt || "").localeCompare(b.createdAt || ""),
  );
}

export async function saveProjectGeneratedPreview(
  projectId: string,
  preview: StoredGeneratedPreview,
): Promise<StoredGeneratedPreview[]> {
  const storedPreview = preview.imageUrl
    ? { ...preview, imageDataUrl: preview.imageUrl }
    : preview;
  if (preview.viewMode === "chat") {
    const cached = inMemoryChatPreviews.get(projectId) || [];
    inMemoryChatPreviews.set(
      projectId,
      mergePreviewLists([storedPreview], cached, 50),
    );
  }

  const existing = await loadProjectDesignBundle(projectId).catch(() => ({
    projectId,
    uploads: [],
    generatedPreviews: [],
  }));

  const nextPreviews = [
    storedPreview,
    ...(existing.generatedPreviews || []).filter((p) => p.id !== storedPreview.id),
  ].slice(0, 50);

  if (typeof indexedDB === "undefined") {
    return nextPreviews;
  }

  const database = await openProjectMaterialsDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, "readwrite");
    const payload: ProjectDesignBundle = {
      projectId,
      uploads: existing.uploads || [],
      generatedPreviews: nextPreviews,
      updatedAt: new Date().toISOString(),
    };
    transaction.objectStore(STORE_NAME).put(payload);
    transaction.oncomplete = () => {
      database.close();
      dispatchMaterialsUpdated(projectId);
      resolve(nextPreviews);
    };
    transaction.onerror = () => {
      database.close();
      reject(
        transaction.error || new Error("Could not save generated design preview."),
      );
    };
    transaction.onabort = () => {
      database.close();
      reject(
        transaction.error || new Error("Could not save generated design preview."),
      );
    };
  });
}

export async function loadProjectChatImages(
  projectId: string,
): Promise<StoredGeneratedPreview[]> {
  const cached = inMemoryChatPreviews.get(projectId) || [];
  let dbChatPreviews: StoredGeneratedPreview[] = [];
  if (typeof indexedDB !== "undefined") {
    try {
      const bundle = await loadProjectDesignBundle(projectId);
      dbChatPreviews = (bundle.generatedPreviews || []).filter(
        (p) => p.viewMode === "chat" && Boolean(p.imageDataUrl),
      );
    } catch {
      dbChatPreviews = [];
    }
  }
  const merged = mergePreviewLists(cached, dbChatPreviews, 50).sort((a, b) =>
    (a.createdAt || "").localeCompare(b.createdAt || ""),
  );
  inMemoryChatPreviews.set(projectId, merged);
  return merged;
}

export async function patchProjectChatImageMeta(
  projectId: string,
  previewId: string,
  patch: Partial<StoredGeneratedPreview>,
): Promise<void> {
  const cached = inMemoryChatPreviews.get(projectId) || [];
  const nextCached = cached.map((p) =>
    p.id === previewId ? { ...p, ...patch } : p,
  );
  inMemoryChatPreviews.set(projectId, nextCached);

  if (typeof indexedDB === "undefined") return;
  try {
    const bundle = await loadProjectDesignBundle(projectId);
    const existing = (bundle.generatedPreviews || []).find(
      (p) => p.id === previewId,
    );
    if (!existing) return;
    await saveProjectGeneratedPreview(projectId, { ...existing, ...patch });
  } catch {
    // Keep updated in-memory cache
  }
}

export async function deleteProjectGeneratedPreview(
  projectId: string,
  previewId: string,
): Promise<StoredGeneratedPreview[]> {
  const existing = await loadProjectDesignBundle(projectId).catch(() => ({
    projectId,
    uploads: [],
    generatedPreviews: [],
  }));

  const nextPreviews = (existing.generatedPreviews || []).filter(
    (p) => p.id !== previewId,
  );

  const database = await openProjectMaterialsDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, "readwrite");
    const payload: ProjectDesignBundle = {
      projectId,
      uploads: existing.uploads || [],
      generatedPreviews: nextPreviews,
      updatedAt: new Date().toISOString(),
    };
    transaction.objectStore(STORE_NAME).put(payload);
    transaction.oncomplete = () => {
      database.close();
      dispatchMaterialsUpdated(projectId);
      resolve(nextPreviews);
    };
    transaction.onerror = () => {
      database.close();
      reject(
        transaction.error ||
          new Error("Could not delete generated design preview."),
      );
    };
    transaction.onabort = () => {
      database.close();
      reject(
        transaction.error ||
          new Error("Could not delete generated design preview."),
      );
    };
  });
}

export interface UploadChatEditPayload {
  uploadId?: string;
  file?: File;
  imageUrl?: string;
  imageStoragePath?: string;
  itemType: string;
  title: string;
  notes?: string;
}

export function createProjectMaterialPreviewUrl(
  material: Pick<StoredProjectMaterial, "file" | "imageUrl">,
): string {
  if (material.imageUrl) return material.imageUrl;
  if (material.file) return URL.createObjectURL(material.file);
  throw new Error("Project asset has no file or Firebase image URL.");
}

export function revokeProjectMaterialPreviewUrl(url: string): void {
  if (url.startsWith("blob:")) URL.revokeObjectURL(url);
}

const SUPPORTED_CHAT_IMAGE_DATA_URL_RE = /^data:image\/(?:png|jpeg|jpg|webp);base64,/i;

/**
 * Converts an uploaded File into a base64 PNG/JPEG/WebP data URL accepted by
 * `/api/ai/generate-item-image`.
 */
export async function fileToImageDataUrl(file: File): Promise<string> {
  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    if (typeof FileReader !== "undefined") {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          resolve(reader.result);
        } else {
          reject(new Error("Could not read uploaded image."));
        }
      };
      reader.onerror = () =>
        reject(reader.error || new Error("Could not read uploaded image."));
      reader.readAsDataURL(file);
      return;
    }

    // Fallback for non-DOM environments (e.g. unit tests)
    file
      .arrayBuffer()
      .then((buf) => {
        const mime = /^image\/(?:png|jpeg|jpg|webp)$/i.test(file.type)
          ? file.type.toLowerCase() === "image/jpg"
            ? "image/jpeg"
            : file.type.toLowerCase()
          : "image/png";
        const base64 = Buffer.from(buf).toString("base64");
        resolve(`data:${mime};base64,${base64}`);
      })
      .catch(reject);
  });

  if (SUPPORTED_CHAT_IMAGE_DATA_URL_RE.test(rawDataUrl)) {
    return rawDataUrl;
  }

  // If MIME type was stripped/unknown, try normalizing through an HTMLImageElement + canvas to PNG
  if (typeof document !== "undefined" && typeof Image !== "undefined") {
    try {
      const objectUrl = URL.createObjectURL(file);
      try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = () => reject(new Error("Could not decode image."));
          el.src = objectUrl;
        });
        const w = Math.max(1, img.naturalWidth || img.width || 512);
        const h = Math.max(1, img.naturalHeight || img.height || 512);
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, w, h);
          const pngUrl = canvas.toDataURL("image/png");
          if (SUPPORTED_CHAT_IMAGE_DATA_URL_RE.test(pngUrl)) {
            return pngUrl;
          }
        }
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    } catch {
      // Fall through to base64 header repair below
    }
  }

  const commaIdx = rawDataUrl.indexOf(",");
  if (commaIdx !== -1) {
    return `data:image/png;base64,${rawDataUrl.slice(commaIdx + 1)}`;
  }
  return rawDataUrl;
}

