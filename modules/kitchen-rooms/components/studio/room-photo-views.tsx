"use client";

/**
 * Drawings page: realistic photos of the room, one looking at each wall.
 *
 * The 3D design is rendered off-screen from inside the room (one view per
 * wall), and each view is repainted by the image model as a real interior
 * photograph. Photos are saved per project in the browser, so they are only
 * made again when the user asks (e.g. after changing the design).
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Download, ImageIcon, Loader2, RefreshCw, X } from "lucide-react";
import { Viewer3D, type CapturedRoomView } from "@/modules/kitchen-rooms/components/editor/viewer-3d";
import { kitchenApiUrl } from "@/modules/kitchen-rooms/lib/kitchen-paths";
import { projectThemeSummary } from "@/modules/kitchen-rooms/lib/ai/project-theme";
import { designSignature, ROOM_SIDES, SIDE_LABEL, type RoomSide } from "@/modules/kitchen-rooms/lib/3d/room-views";
import type { ProjectDesign } from "@/modules/kitchen-rooms/types/design";

interface SavedPhotos {
  signature: string;
  createdAt: number;
  photos: Partial<Record<RoomSide, string>>;
}

type Slot =
  | { status: "empty" }
  | { status: "working" }
  | { status: "done"; image: string }
  | { status: "error"; message: string };

// --- Saved photos (IndexedDB, one record per project) -----------------------

const DB_NAME = "kr-room-photos";
const STORE = "photos";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function loadSaved(projectId: string): Promise<SavedPhotos | null> {
  try {
    const db = await openDb();
    return await new Promise((resolve) => {
      const req = db.transaction(STORE, "readonly").objectStore(STORE).get(projectId);
      req.onsuccess = () => resolve((req.result as SavedPhotos) ?? null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

async function savePhotos(projectId: string, value: SavedPhotos): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put(value, projectId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Not saved (private window etc.): photos still show for this visit.
  }
}

// ---------------------------------------------------------------------------

const emptySlots = (): Record<RoomSide, Slot> => ({
  north: { status: "empty" },
  east: { status: "empty" },
  south: { status: "empty" },
  west: { status: "empty" },
});

interface Props {
  project: ProjectDesign;
  selectedHardware?: "gold-bar" | "gold-pull" | "matte-black" | "nickel";
}

export function RoomPhotoViews({ project, selectedHardware }: Props) {
  const signature = useMemo(
    () =>
      designSignature({
        d: project.dimensions,
        o: project.objects,
        m: project.materials,
        w: project.openings,
      }),
    [project.dimensions, project.objects, project.materials, project.openings],
  );
  const [slots, setSlots] = useState<Record<RoomSide, Slot>>(emptySlots);
  const slotsRef = useRef(slots);
  const [savedSignature, setSavedSignature] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [viewer, setViewer] = useState<RoomSide | null>(null);
  const views = useRef<Partial<Record<RoomSide, string>>>({});
  const run = useRef(0);
  const latest = useRef({ project, signature });
  useEffect(() => {
    latest.current = { project, signature };
    slotsRef.current = slots;
  });

  const busy = capturing || ROOM_SIDES.some((s) => slots[s].status === "working");
  const hasPhotos = ROOM_SIDES.some((s) => slots[s].status === "done");
  const outdated = hasPhotos && savedSignature !== null && savedSignature !== signature && !busy;

  /** Turn one captured 3D view into a photo. */
  const makePhoto = useCallback(async (side: RoomSide, id: number): Promise<string | null> => {
    const view = views.current[side];
    if (!view) return null;
    setSlots((s) => ({ ...s, [side]: { status: "working" } }));
    const { project: p } = latest.current;
    try {
      const res = await fetch(kitchenApiUrl("/ai/room-photo"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageDataUrl: view,
          side,
          roomType: p.roomType || "kitchen",
          notes: projectThemeSummary(p.materials) || "",
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { imageDataUrl?: string; error?: string };
      if (id !== run.current) return null;
      if (!res.ok || !data.imageDataUrl) {
        setSlots((s) => ({ ...s, [side]: { status: "error", message: data.error || "This photo could not be made." } }));
        return null;
      }
      setSlots((s) => ({ ...s, [side]: { status: "done", image: data.imageDataUrl! } }));
      return data.imageDataUrl;
    } catch {
      if (id === run.current) {
        setSlots((s) => ({ ...s, [side]: { status: "error", message: "Network error. Check your connection." } }));
      }
      return null;
    }
  }, []);

  /** Save whatever photos are finished, under the design they were made from. */
  const persist = useCallback(
    (photos: Partial<Record<RoomSide, string>>, sig: string) => {
      if (!Object.keys(photos).length) return;
      setSavedSignature(sig);
      void savePhotos(project.id, { signature: sig, createdAt: Date.now(), photos });
    },
    [project.id],
  );

  /** Called by the off-screen 3D view once it can render. */
  const onCapture = useCallback(
    (capture: (() => Promise<CapturedRoomView[]>) | null) => {
      if (!capture) return;
      const id = run.current;
      const sig = latest.current.signature;
      void capture().then(async (shots) => {
        if (id !== run.current) return;
        setCapturing(false);
        if (!shots.length) {
          setSlots(() => {
            const next = emptySlots();
            for (const side of ROOM_SIDES) next[side] = { status: "error", message: "Could not render the room." };
            return next;
          });
          return;
        }
        views.current = Object.fromEntries(shots.map((s) => [s.side, s.dataUrl]));
        const results = await Promise.all(shots.map((s) => makePhoto(s.side, id)));
        if (id !== run.current) return;
        const photos: Partial<Record<RoomSide, string>> = {};
        shots.forEach((s, i) => {
          if (results[i]) photos[s.side] = results[i]!;
        });
        persist(photos, sig);
      });
    },
    [makePhoto, persist],
  );

  const generate = useCallback(() => {
    run.current++;
    views.current = {};
    setSlots(() => {
      const next = emptySlots();
      for (const side of ROOM_SIDES) next[side] = { status: "working" };
      return next;
    });
    setCapturing(true);
  }, []);

  /** Make one failed photo again (the 3D view of that wall is kept). */
  const retry = useCallback(
    async (side: RoomSide) => {
      if (!views.current[side]) {
        generate();
        return;
      }
      const id = run.current;
      const image = await makePhoto(side, id);
      if (!image || id !== run.current) return;
      const photos: Partial<Record<RoomSide, string>> = { [side]: image };
      for (const k of ROOM_SIDES) {
        const slot = slotsRef.current[k];
        if (k !== side && slot.status === "done") photos[k] = slot.image;
      }
      persist(photos, savedSignature ?? latest.current.signature);
    },
    [generate, makePhoto, persist, savedSignature],
  );

  // Show saved photos; make them the first time this project is opened here.
  useEffect(() => {
    let cancelled = false;
    void loadSaved(project.id).then((saved) => {
      if (cancelled) return;
      setLoaded(true);
      if (saved && Object.keys(saved.photos).length) {
        setSavedSignature(saved.signature);
        setSlots(() => {
          const next = emptySlots();
          for (const side of ROOM_SIDES) {
            const image = saved.photos[side];
            if (image) next[side] = { status: "done", image };
          }
          return next;
        });
      } else {
        generate();
      }
    });
    return () => {
      cancelled = true;
      run.current++;
    };
  }, [project.id, generate]);

  const download = (side: RoomSide) => {
    const slot = slots[side];
    if (slot.status !== "done") return;
    const a = document.createElement("a");
    a.href = slot.image;
    a.download = `${(project.name || "room").replace(/[^\w-]+/g, "-").toLowerCase()}-${side}-wall.jpg`;
    a.click();
  };

  const doneSides = ROOM_SIDES.filter((s) => slots[s].status === "done");
  const step = (dir: 1 | -1) => {
    if (!viewer || !doneSides.length) return;
    const i = doneSides.indexOf(viewer);
    setViewer(doneSides[(i + dir + doneSides.length) % doneSides.length]);
  };

  useEffect(() => {
    if (!viewer) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setViewer(null);
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-slate-50">
      {/* Off-screen 3D render used only to frame each wall (never shown). */}
      {capturing && (
        <div aria-hidden className="pointer-events-none absolute left-0 top-0 h-[600px] w-[900px] opacity-0 -z-10">
          <Viewer3D
            walkthrough
            onRoomViewCapture={onCapture}
            projectId={project.id}
            dimensions={project.dimensions}
            objects={project.objects}
            materials={project.materials}
            openings={project.openings}
            selectedObjectId={null}
            onSelectObject={() => {}}
            selectedHardware={selectedHardware}
            showCeiling
            autoRotate={false}
            isActive
            lightingPanelOpen={false}
            isRightPanelOpen={false}
          />
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Room photos</h2>
          <p className="text-[12px] text-slate-500">
            {busy
              ? "Creating realistic photos of each wall… this takes about a minute."
              : "Realistic photos of your design, one for each wall."}
          </p>
        </div>
        {loaded && (
          <button
            type="button"
            onClick={generate}
            disabled={busy}
            className="flex items-center gap-1.5 rounded-lg bg-[#003f7d] px-3 py-2 text-[12px] font-semibold text-white hover:bg-[#00336a] disabled:opacity-60"
          >
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
            {hasPhotos ? "Update photos" : "Create photos"}
          </button>
        )}
      </div>

      {outdated && (
        <div className="mx-4 mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] text-amber-800">
          Your design has changed since these photos were made. Press <strong>Update photos</strong> to see the
          latest design.
        </div>
      )}

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-y-auto p-4 md:grid-cols-2">
        {ROOM_SIDES.map((side) => {
          const slot = slots[side];
          return (
            <figure key={side} className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
              <div className="relative aspect-[3/2] w-full bg-slate-100">
                {slot.status === "done" && (
                  <button type="button" onClick={() => setViewer(side)} className="block h-full w-full cursor-zoom-in">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={slot.image} alt={`${SIDE_LABEL[side]} photo`} className="h-full w-full object-cover" />
                  </button>
                )}
                {slot.status === "working" && (
                  <div className="luma-skeleton flex h-full w-full flex-col items-center justify-center gap-2 text-slate-500">
                    <Loader2 className="h-6 w-6 animate-spin" />
                    <span className="text-[12px] font-medium">Creating photo…</span>
                  </div>
                )}
                {slot.status === "error" && (
                  <div className="flex h-full w-full flex-col items-center justify-center gap-2 px-6 text-center">
                    <p className="text-[12px] text-slate-600">{slot.message}</p>
                    <button
                      type="button"
                      onClick={() => void retry(side)}
                      className="flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[12px] font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <RefreshCw className="h-3.5 w-3.5" /> Try again
                    </button>
                  </div>
                )}
                {slot.status === "empty" && (
                  <div className="flex h-full w-full items-center justify-center text-slate-400">
                    <ImageIcon className="h-7 w-7" />
                  </div>
                )}
              </div>
              <figcaption className="flex items-center justify-between px-3 py-2">
                <span className="text-[12.5px] font-semibold text-slate-800">{SIDE_LABEL[side]}</span>
                {slot.status === "done" && (
                  <button
                    type="button"
                    onClick={() => download(side)}
                    aria-label={`Download ${SIDE_LABEL[side]} photo`}
                    className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                  >
                    <Download className="h-4 w-4" />
                  </button>
                )}
              </figcaption>
            </figure>
          );
        })}
      </div>

      {viewer && slots[viewer].status === "done" && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${SIDE_LABEL[viewer]} photo`}
          className="absolute inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
          onClick={() => setViewer(null)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={(slots[viewer] as { image: string }).image}
            alt={`${SIDE_LABEL[viewer]} photo`}
            className="max-h-full max-w-full rounded-lg object-contain"
            onClick={(e) => e.stopPropagation()}
          />
          <span className="absolute left-4 top-4 rounded-full bg-black/50 px-3 py-1 text-[12px] font-semibold text-white">
            {SIDE_LABEL[viewer]}
          </span>
          <button
            type="button"
            aria-label="Close"
            onClick={() => setViewer(null)}
            className="absolute right-4 top-4 rounded-full bg-black/50 p-2 text-white hover:bg-black/70"
          >
            <X className="h-5 w-5" />
          </button>
          {doneSides.length > 1 && (
            <>
              <button
                type="button"
                aria-label="Previous photo"
                onClick={(e) => {
                  e.stopPropagation();
                  step(-1);
                }}
                className="absolute left-4 top-1/2 -translate-y-1/2 rounded-full bg-black/50 p-2 text-white hover:bg-black/70"
              >
                <ChevronLeft className="h-6 w-6" />
              </button>
              <button
                type="button"
                aria-label="Next photo"
                onClick={(e) => {
                  e.stopPropagation();
                  step(1);
                }}
                className="absolute right-4 top-1/2 -translate-y-1/2 rounded-full bg-black/50 p-2 text-white hover:bg-black/70"
              >
                <ChevronRight className="h-6 w-6" />
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
