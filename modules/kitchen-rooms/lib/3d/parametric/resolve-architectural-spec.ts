import { kitchenApiUrl } from "@/modules/kitchen-rooms/lib/kitchen-paths";
/**
 * Client side: get the ceiling / door / window / cabinet spec for a stored
 * asset. Assets made before specs existed are sent once to
 * /api/ai/architectural-spec (vision), and the spec is saved back onto the
 * asset so the next apply is instant.
 */
import { loadProjectMaterials, saveProjectMaterials, type StoredProjectMaterial } from "@/modules/kitchen-rooms/lib/projects/project-material-storage";
import { sanitizeCeilingSpec, sanitizeDoorSpec, type CeilingSpec, type DoorSpec } from "./architectural-spec";
import { sanitizeCabinetSpec, type CabinetSpec } from "./cabinet-spec";
import { sanitizeWindowSpec, type WindowSpec } from "./window-spec";

export type ArchKind = "ceiling" | "door" | "window" | "cabinet";

export type ResolvedArchSpec =
  | { ok: true; kind: "ceiling"; spec: CeilingSpec; extracted: boolean }
  | { ok: true; kind: "door"; spec: DoorSpec; extracted: boolean }
  | { ok: true; kind: "window"; spec: WindowSpec; extracted: boolean }
  | { ok: true; kind: "cabinet"; spec: CabinetSpec; extracted: boolean }
  | { ok: false; error: string };

const FIELD = {
  ceiling: "ceilingSpec",
  door: "doorSpec",
  window: "windowSpec",
  cabinet: "cabinetSpec",
} as const satisfies Record<ArchKind, keyof StoredProjectMaterial>;

function sanitize(kind: ArchKind, raw: unknown): ResolvedArchSpec & { ok: true } {
  switch (kind) {
    case "ceiling":
      return { ok: true, kind, spec: sanitizeCeilingSpec(raw), extracted: false };
    case "door":
      return { ok: true, kind, spec: sanitizeDoorSpec(raw), extracted: false };
    case "window":
      return { ok: true, kind, spec: sanitizeWindowSpec(raw), extracted: false };
    case "cabinet":
      return { ok: true, kind, spec: sanitizeCabinetSpec(raw), extracted: false };
  }
}

async function fileToDataUrl(file: Blob): Promise<string> {
  const buf = new Uint8Array(await file.arrayBuffer());
  let bin = "";
  for (let i = 0; i < buf.length; i += 0x8000) {
    bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  }
  return `data:${file.type || "image/png"};base64,${btoa(bin)}`;
}

export async function resolveArchitecturalSpecForUpload(
  projectId: string,
  uploadId: string,
  kind: ArchKind,
  room?: { width: number; length: number; height: number },
  forceRefresh = false,
): Promise<ResolvedArchSpec> {
  const all = await loadProjectMaterials(projectId).catch(() => []);
  const upload = all.find((u) => u.id === uploadId);
  if (!upload) return { ok: false, error: "The asset was not found in this project." };
  const stored = forceRefresh ? undefined : upload[FIELD[kind]];
  if (stored) return sanitize(kind, stored);

  let res: Response;
  try {
    res = await fetch(kitchenApiUrl("/ai/architectural-spec"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind,
        imageDataUrl: upload.file ? await fileToDataUrl(upload.file) : undefined,
        imageStoragePath: upload.imageStoragePath,
        prompt: [upload.itemType, upload.notes].filter(Boolean).join(": "),
        title: upload.notes?.split(" — ")[0]?.slice(0, 60) || undefined,
        room,
      }),
    });
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Network error." };
  }
  const data = (await res.json().catch(() => ({}))) as { spec?: unknown; error?: string };
  if (!res.ok || !data.spec) {
    return { ok: false, error: data.error || `Reading the ${kind} design failed (${res.status}).` };
  }
  const resolved = { ...sanitize(kind, data.spec), extracted: true };
  const latest = await loadProjectMaterials(projectId).catch(() => all);
  await saveProjectMaterials(
    projectId,
    latest.map((u) => (u.id === uploadId ? { ...u, [FIELD[kind]]: resolved.spec } : u)),
  );
  return resolved;
}
