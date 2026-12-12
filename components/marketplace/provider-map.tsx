"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { ProviderCard } from "@/components/shared/provider-card";
import {
  GoogleMap,
  MapMarker,
  fitWithin,
  paddedBounds,
  type LatLng,
  useGoogleMap,
} from "@/components/shared/google-map";
import type { Provider } from "@/lib/types";

type MapCtx = NonNullable<ReturnType<typeof useGoogleMap>>;


function hasValidCoords(provider: Provider) {
  return (
    Number.isFinite(provider.lat) &&
    Number.isFinite(provider.lng) &&
    !(provider.lat === 0 && provider.lng === 0)
  );
}

/** Keep one marker per list provider when several share the same API coordinates. */
function withSpreadCoords(providers: Provider[]): Provider[] {
  const groups = new Map<string, number>();
  return providers.map((provider) => {
    if (!hasValidCoords(provider)) return provider;
    const key = `${provider.lat.toFixed(5)},${provider.lng.toFixed(5)}`;
    const index = groups.get(key) ?? 0;
    groups.set(key, index + 1);
    if (index === 0) return provider;
    const angle = index * (Math.PI / 3.2);
    const radius = 0.0011 * Math.ceil(index / 6);
    return {
      ...provider,
      lat: provider.lat + Math.sin(angle) * radius,
      lng: provider.lng + Math.cos(angle) * radius,
    };
  });
}

/** Great-circle miles (map focus radius). */
function milesBetween(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const h =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 3958.8 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Drop the outer 5% on each side of lat and lng (a few far-away offices no longer zoom the map out). */
function trimOutliers<T extends { lat: number; lng: number }>(points: T[]): T[] {
  if (points.length < 8) return points;
  const cut = (values: number[]) => {
    const sorted = [...values].sort((a, b) => a - b);
    const k = Math.floor(sorted.length * 0.05);
    return [sorted[k], sorted[sorted.length - 1 - k]] as const;
  };
  const [latLo, latHi] = cut(points.map((p) => p.lat));
  const [lngLo, lngHi] = cut(points.map((p) => p.lng));
  const kept = points.filter((p) => p.lat >= latLo && p.lat <= latHi && p.lng >= lngLo && p.lng <= lngHi);
  return kept.length >= 2 ? kept : points;
}

/** How long after the user drags / zooms / wheels the map the scroll sync stays paused. */
const USER_MAP_PAUSE_MS = 6000;

function markerInitials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0] ?? ""}${words[1][0] ?? ""}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase() || "PRO";
}


function markerPill(provider: Provider, active: boolean) {
  const label = markerInitials(provider.companyName).replace(/[&<>"']/g, "");
  return `<div class="rs-pill${active ? " is-active" : ""}">${label}</div>`;
}

/** The ProviderCard opened from a marker, kept beside the marker as the map moves. */
function MarkerBoundCard({
  ctx,
  container,
  provider,
  onClose,
}: {
  ctx: MapCtx;
  container: HTMLElement;
  provider: Provider;
  onClose: () => void;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ left: 0, top: 0, ready: false });

  useEffect(() => {
    const CARD_WIDTH = 320;
    const MARKER_HEIGHT = 28;
    const GAP = 12;
    const { map, google } = ctx;
    // Empty overlay: only used for its projection (lat/lng → pixel in the map box).
    const projector = new google.maps.OverlayView();
    const update = () => {
      try {
        const projection = projector.getProjection();
        if (!projection) return;
        const point = projection.fromLatLngToContainerPixel(new google.maps.LatLng(provider.lat, provider.lng));
        if (!point) return;
        const size = { x: container.clientWidth, y: container.clientHeight };
        const height = cardRef.current?.offsetHeight ?? 420;
        const spaceAbove = point.y - MARKER_HEIGHT;
        const placeBelow = spaceAbove < height + GAP && size.y - point.y > spaceAbove;
        let left = point.x - CARD_WIDTH / 2;
        left = Math.max(16, Math.min(left, size.x - CARD_WIDTH - 16));
        let top = placeBelow ? point.y + GAP : point.y - MARKER_HEIGHT - height - GAP;
        top = Math.max(16, Math.min(top, size.y - height - 16));
        setBox({ left, top, ready: true });
      } catch {
        /* map tearing down */
      }
    };
    projector.onAdd = () => {};
    projector.onRemove = () => {};
    projector.draw = update;
    projector.setMap(map);
    const listener = map.addListener("bounds_changed", update);
    const frame = requestAnimationFrame(update);
    return () => {
      cancelAnimationFrame(frame);
      listener.remove();
      projector.setMap(null);
    };
  }, [ctx, container, provider]);

  return createPortal(
    <div
      ref={cardRef}
      className="absolute z-[1200] w-80"
      style={{ left: box.left, top: box.top, visibility: box.ready ? "visible" : "hidden" }}
      onClick={(event) => event.stopPropagation()}
    >
      <button
        type="button"
        className="absolute top-0 right-0 z-20 flex size-6 translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-foreground shadow-md"
        onClick={onClose}
        aria-label="Close"
      >
        <X className="size-3.5" />
      </button>
      <ProviderCard provider={provider} visual className="h-auto" />
    </div>,
    container,
  );
}

type ProviderMapProps = {
  providers: Provider[];
  selectedId: string | null;
  hoveredId: string | null;
  fitToken: number;
  onSelect: (id: string) => void;
  onHover: (id: string | null) => void;
  /** State-only search (e.g. "CO"): the fit uses that state's Pros, not out-of-state offices. */
  focusState?: string;
  /** Searched point (city / ZIP / detected): the fit covers Pros within 60 mi of it. */
  focusPoint?: { lat: number; lng: number } | null;
  /** Cards currently in view in the list: the map eases to them (scroll sync). */
  focusIds?: string[];
};


export function ProviderMap({
  providers,
  selectedId,
  hoveredId,
  fitToken,
  onSelect,
  onHover,
  focusState = "",
  focusPoint = null,
  focusIds,
}: ProviderMapProps) {
  /** Last time the user moved the map by hand (scroll sync waits USER_MAP_PAUSE_MS after it). */
  const userMovedAt = useRef(0);
  const lastFocusKey = useRef("");
  const wrapperRef = useRef<HTMLDivElement>(null);
  const fitted = useRef(false);
  const lastFit = useRef(-1);
  const lastIds = useRef("");
  const lastSelected = useRef<string | null>(null);

  const [ctx, setCtx] = useState<MapCtx | null>(null);
  const [container, setContainer] = useState<HTMLElement | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  const mappable = useMemo(
    () => withSpreadCoords(providers.filter(hasValidCoords)),
    [providers],
  );

  const center = useMemo<[number, number]>(() => {
    if (!mappable.length) return [39.8283, -98.5795];
    const lat = mappable.reduce((sum, provider) => sum + provider.lat, 0) / mappable.length;
    const lng = mappable.reduce((sum, provider) => sum + provider.lng, 0) / mappable.length;
    return [lat, lng];
    // Initial view only; later fits move the map.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setContainer(wrapperRef.current);
  }, []);

  // Hand interaction (not programmatic fits) pauses the list scroll sync for a moment.
  useEffect(() => {
    if (!ctx) return;
    const div = ctx.map.getDiv() as HTMLElement;
    const markUser = () => {
      userMovedAt.current = Date.now();
    };
    div.addEventListener("pointerdown", markUser, { passive: true });
    div.addEventListener("wheel", markUser, { passive: true });
    return () => {
      div.removeEventListener("pointerdown", markUser);
      div.removeEventListener("wheel", markUser);
    };
  }, [ctx]);

  useEffect(() => {
    if (openId && !mappable.some((provider) => provider.id === openId)) {
      setOpenId(null);
    }
  }, [openId, mappable]);

  // Fit / fly-to — same rules as before (focus area, trimmed outliers, keep view on appended pages).
  useEffect(() => {
    if (!ctx || !mappable.length) return;
    const { map, google } = ctx;

    const ids = mappable.map((provider) => provider.id).join();
    // A next page appended by infinite scroll extends the id list: keep the current view.
    const appended = Boolean(lastIds.current) && ids.startsWith(lastIds.current);
    const shouldFit =
      !fitted.current || lastFit.current !== fitToken || (lastIds.current !== ids && !appended);
    if (appended) lastIds.current = ids;

    if (shouldFit) {
      if (lastFit.current !== fitToken) userMovedAt.current = 0; // Re-center resumes the sync.
      fitted.current = true;
      lastFit.current = fitToken;
      lastIds.current = ids;
      lastFocusKey.current = "";
      try {
        let fitSet = mappable;
        if (focusPoint) {
          const near = mappable.filter((provider) => milesBetween(focusPoint, provider) <= 60);
          if (near.length) fitSet = near;
        } else if (focusState) {
          const code = focusState.toUpperCase();
          const inState = mappable.filter((provider) => (provider.state || "").toUpperCase() === code);
          if (inState.length) fitSet = inState;
        }
        fitSet = trimOutliers(fitSet);
        const { bounds, samePoint } = paddedBounds(google, fitSet, 0.12);
        if (samePoint || fitSet.length === 1) {
          map.setCenter({ lat: fitSet[0].lat, lng: fitSet[0].lng });
          map.setZoom(11);
        } else {
          fitWithin(google, map, bounds, { maxZoom: 12 });
        }
      } catch {
        /* ignore */
      }
      lastSelected.current = selectedId;
      return;
    }

    if (selectedId && selectedId !== lastSelected.current) {
      const selected = mappable.find((provider) => provider.id === selectedId);
      if (selected) {
        try {
          const nextZoom = Math.min(Math.max(map.getZoom() ?? 11, 11), 13);
          map.panTo({ lat: selected.lat, lng: selected.lng });
          map.setZoom(nextZoom);
        } catch {
          /* ignore */
        }
      }
    }
    lastSelected.current = selectedId;
    // focusPoint / focusState are read at fit time (a new search also changes the list → refit).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ctx, fitToken, mappable, selectedId]);

  // Scroll sync: ease to the cards in view in the list — unless the user just moved the map.
  const focusKey = (focusIds ?? []).join();
  useEffect(() => {
    if (!ctx || !focusKey || focusKey === lastFocusKey.current) return;
    if (Date.now() - userMovedAt.current < USER_MAP_PAUSE_MS) return;
    const { map, google } = ctx;
    const wanted = new Set(focusKey.split(","));
    // Only Pros in the searched area: a listed Pro whose office is elsewhere must not move the map
    // out of the state.
    const code = focusState.toUpperCase();
    const points: LatLng[] = mappable.filter(
      (provider) =>
        wanted.has(provider.id) &&
        (focusPoint
          ? milesBetween(focusPoint, provider) <= 60
          : !code || (provider.state || "").toUpperCase() === code),
    );
    if (!points.length) return;
    lastFocusKey.current = focusKey;
    try {
      const { bounds, samePoint } = paddedBounds(google, points, 0.25);
      if (points.length === 1 || samePoint) {
        map.panTo({ lat: points[0].lat, lng: points[0].lng });
        map.setZoom(Math.max(map.getZoom() ?? 12, 12));
      } else {
        fitWithin(google, map, bounds, { maxZoom: 13 });
      }
    } catch {
      /* map tearing down */
    }
  }, [ctx, focusKey, focusPoint, focusState, mappable]);

  const preview = mappable.find((provider) => provider.id === openId) ?? null;

  return (
    <div ref={wrapperRef} className="rs-map relative h-full min-h-52 w-full">
      <GoogleMap
        center={center}
        zoom={11}
        scrollWheelZoom
        onReady={setCtx}
        onMapClick={() => setOpenId(null)}
      >
        {mappable.map((provider) => {
          const active = provider.id === selectedId || provider.id === hoveredId || provider.id === openId;
          return (
            <MapMarker
              key={provider.id}
              position={{ lat: provider.lat, lng: provider.lng }}
              html={markerPill(provider, active)}
              zIndex={active ? 80 : 0}
              title={provider.companyName}
              onClick={() => {
                onSelect(provider.id);
                setOpenId(provider.id);
              }}
              onMouseOver={() => onHover(provider.id)}
              onMouseOut={() => onHover(null)}
            />
          );
        })}
      </GoogleMap>

      {ctx && !mappable.length ? (
        <div className="pointer-events-none absolute inset-0 z-[500] flex items-center justify-center bg-muted/80 text-sm text-muted-foreground">
          No professionals mapped for this category yet.
        </div>
      ) : null}

      {ctx && container && preview ? (
        <MarkerBoundCard ctx={ctx} container={container} provider={preview} onClose={() => setOpenId(null)} />
      ) : null}
    </div>
  );
}
