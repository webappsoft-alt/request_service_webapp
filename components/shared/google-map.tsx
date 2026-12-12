"use client";

/**
 * Google Maps for every map on the site (replaces Leaflet / OpenStreetMap, 2026-12-12).
 *
 * <GoogleMap> creates a google.maps.Map (roadmap) and shares it with its children through context.
 * The children are small Google-native building blocks with the same look as before:
 *   <MapMarker>       HTML marker (our pills / pins / flags), optional hover tooltip and click popup
 *   <MapCircleMarker> small round dot with a pixel radius
 *   <MapPolyline>     route lines (solid or dashed)
 *   <FitMapBounds> / <RecenterMap>  view fitting, same props as the old Leaflet helpers
 *
 * Key + script: the same NEXT_PUBLIC_GOOGLE_PLACES_API_KEY (or NEXT_PUBLIC_GOOGLE_MAPS_API_KEY) and
 * the same one-time loader as the address autocomplete (lib/google-maps.ts) — one script per page.
 * Needs "Maps JavaScript API" enabled for that key in Google Cloud.
 *
 * If the key is missing, the script fails or Google rejects the key (gm_authFailure: API not
 * enabled / domain not allowed / billing), the map area shows a clear "Map unavailable" message
 * instead — the rest of the page keeps working.
 */
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { MapPinOff } from "lucide-react";
import { useTheme } from "next-themes";
import { getGoogleMapsApiKey, loadGoogleMapsScript } from "@/lib/google-maps";
import { cn } from "@/lib/utils";

/* eslint-disable @typescript-eslint/no-explicit-any -- the google maps global has no bundled types */
type GoogleNs = any;
type GMap = any;

export type LatLng = { lat: number; lng: number };
type CenterInput = LatLng | [number, number];

type MapCtx = { map: GMap; google: GoogleNs };
const MapContext = createContext<MapCtx | null>(null);

/** The map and the google namespace, inside <GoogleMap>. null until the map exists. */
export function useGoogleMap(): MapCtx | null {
  return useContext(MapContext);
}

function toLatLng(center: CenterInput): LatLng {
  return Array.isArray(center) ? { lat: center[0], lng: center[1] } : center;
}

export function isUsableCoord(point: LatLng | null | undefined): point is LatLng {
  if (!point || !Number.isFinite(point.lat) || !Number.isFinite(point.lng)) return false;
  if (point.lat < -90 || point.lat > 90 || point.lng < -180 || point.lng > 180) return false;
  // 0,0 placeholders mean a missing backend value, not a real place.
  return !(Math.abs(point.lat) < 0.0001 && Math.abs(point.lng) < 0.0001);
}

/* ---------------------------------------------------------------- key / auth failure */

let authFailed = false;
const authListeners = new Set<() => void>();

function watchAuthFailure() {
  const w = window as Window & { gm_authFailure?: (() => void) & { rsWrapped?: boolean } };
  if (w.gm_authFailure?.rsWrapped) return;
  const previous = w.gm_authFailure;
  const handler = Object.assign(
    () => {
      authFailed = true;
      try {
        previous?.();
      } catch {
        /* ignore */
      }
      for (const listener of [...authListeners]) listener();
    },
    { rsWrapped: true },
  );
  w.gm_authFailure = handler;
}

/* ---------------------------------------------------------------- dark style */

const DARK_STYLES = [
  { elementType: "geometry", stylers: [{ color: "#1e293b" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#0f172a" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#94a3b8" }] },
  { featureType: "administrative", elementType: "geometry.stroke", stylers: [{ color: "#334155" }] },
  { featureType: "poi", elementType: "labels.text.fill", stylers: [{ color: "#64748b" }] },
  { featureType: "poi.park", elementType: "geometry", stylers: [{ color: "#1f3a33" }] },
  { featureType: "road", elementType: "geometry", stylers: [{ color: "#334155" }] },
  { featureType: "road", elementType: "geometry.stroke", stylers: [{ color: "#1e293b" }] },
  { featureType: "road.highway", elementType: "geometry", stylers: [{ color: "#475569" }] },
  { featureType: "road", elementType: "labels.text.fill", stylers: [{ color: "#cbd5e1" }] },
  { featureType: "transit", elementType: "geometry", stylers: [{ color: "#273449" }] },
  { featureType: "water", elementType: "geometry", stylers: [{ color: "#0b2545" }] },
  { featureType: "water", elementType: "labels.text.fill", stylers: [{ color: "#64748b" }] },
];

/* ---------------------------------------------------------------- <GoogleMap> */

export type GoogleMapProps = {
  children?: ReactNode;
  className?: string;
  center?: CenterInput;
  zoom?: number;
  /** +/- buttons (bottom right). */
  showZoom?: boolean;
  zoomPosition?: "topleft" | "topright" | "bottomleft" | "bottomright" | false;
  /** Mouse wheel zooms without Ctrl (otherwise Google asks for Ctrl + scroll). */
  scrollWheelZoom?: boolean;
  /** When supplied, the map is fitted to these points whenever they change. */
  fitBoundsPoints?: LatLng[];
  fitBoundsPadding?: number;
  fitBoundsMaxZoom?: number;
  fitBoundsMinZoom?: number;
  /** Map is ready (e.g. imperative callers). */
  onReady?: (ctx: MapCtx) => void;
  /** Click on the map itself (not on a marker). */
  onMapClick?: () => void;
};

type Status = "loading" | "ready" | "error";

export function GoogleMap({
  children,
  className,
  center,
  zoom = 11,
  showZoom = true,
  zoomPosition = "bottomright",
  scrollWheelZoom = false,
  fitBoundsPoints,
  fitBoundsPadding,
  fitBoundsMaxZoom,
  fitBoundsMinZoom,
  onReady,
  onMapClick,
}: GoogleMapProps) {
  const divRef = useRef<HTMLDivElement>(null);
  const [ctx, setCtx] = useState<MapCtx | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [reason, setReason] = useState("");
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";
  const initial = useRef({ center, zoom, isDark, showZoom, zoomPosition, scrollWheelZoom });
  const callbacks = useRef({ onReady, onMapClick });
  useEffect(() => {
    callbacks.current = { onReady, onMapClick };
  });

  useEffect(() => {
    let cancelled = false;
    const fail = (why: string) => {
      if (cancelled) return;
      setReason(why);
      setStatus("error");
      if (process.env.NODE_ENV !== "production") console.warn(`[map] ${why}`);
    };
    const onAuth = () => fail("Google rejected the Maps API key (enable Maps JavaScript API / allow this domain)");
    let clickListener: any = null;

    if (!getGoogleMapsApiKey()) {
      fail("Google Maps API key is missing (NEXT_PUBLIC_GOOGLE_PLACES_API_KEY)");
      return;
    }
    if (authFailed) {
      onAuth();
      return;
    }
    watchAuthFailure();
    authListeners.add(onAuth);
    loadGoogleMapsScript()
      .then(() => {
        if (cancelled || !divRef.current) return;
        const google = (window as Window & { google?: GoogleNs }).google;
        if (!google?.maps?.Map) throw new Error("Google Maps did not initialise");
        const opts = initial.current;
        const positions: Record<string, unknown> = {
          topleft: google.maps.ControlPosition.LEFT_TOP,
          topright: google.maps.ControlPosition.RIGHT_TOP,
          bottomleft: google.maps.ControlPosition.LEFT_BOTTOM,
          bottomright: google.maps.ControlPosition.RIGHT_BOTTOM,
        };
        const start = opts.center ? toLatLng(opts.center) : { lat: 39.8283, lng: -98.5795 };
        const map = new google.maps.Map(divRef.current, {
          center: isUsableCoord(start) ? start : { lat: 39.8283, lng: -98.5795 },
          zoom: opts.center ? opts.zoom : 4,
          mapTypeId: "roadmap",
          disableDefaultUI: true,
          zoomControl: opts.showZoom && opts.zoomPosition !== false,
          zoomControlOptions: opts.zoomPosition ? { position: positions[opts.zoomPosition] } : undefined,
          gestureHandling: opts.scrollWheelZoom ? "greedy" : "cooperative",
          clickableIcons: false,
          styles: opts.isDark ? DARK_STYLES : null,
          minZoom: 2,
          maxZoom: 20,
        });
        clickListener = map.addListener("click", () => callbacks.current.onMapClick?.());
        const next = { map, google };
        setCtx(next);
        setStatus("ready");
        callbacks.current.onReady?.(next);
      })
      .catch((err: unknown) => fail(err instanceof Error ? err.message : "Google Maps failed to load"));

    return () => {
      cancelled = true;
      authListeners.delete(onAuth);
      clickListener?.remove?.();
      setCtx(null);
    };
  }, []);

  // Theme switch: restyle in place.
  useEffect(() => {
    ctx?.map.setOptions({ styles: isDark ? DARK_STYLES : null });
  }, [ctx, isDark]);

  return (
    <div className={cn("relative h-full w-full", className)}>
      <div ref={divRef} className="rs-gmap absolute inset-0" />
      {status === "loading" ? (
        <div className="pointer-events-none absolute inset-0 animate-pulse bg-muted/70" aria-hidden="true" />
      ) : null}
      {status === "error" ? (
        <div
          className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-muted px-6 text-center"
          role="status"
          title={reason}
        >
          <MapPinOff className="size-5 text-muted-foreground" aria-hidden="true" />
          <p className="text-sm font-medium text-foreground">Map unavailable</p>
          <p className="max-w-xs text-xs text-muted-foreground">Google Maps couldn&apos;t load right now.</p>
        </div>
      ) : null}
      {ctx ? (
        <MapContext.Provider value={ctx}>
          {fitBoundsPoints ? (
            <FitMapBounds
              points={fitBoundsPoints}
              padding={fitBoundsPadding}
              maxZoom={fitBoundsMaxZoom}
              minZoom={fitBoundsMinZoom}
              onCenter={center ? { ...toLatLng(center), zoom } : undefined}
            />
          ) : null}
          {children}
        </MapContext.Provider>
      ) : null}
    </div>
  );
}

/* ---------------------------------------------------------------- view helpers */

function mapHasSize(map: GMap) {
  const div = map.getDiv() as HTMLElement;
  return div.clientWidth > 0 && div.clientHeight > 0;
}

/** Bounds of the points, grown by `pad` of their span on every side (Leaflet's bounds.pad). */
export function paddedBounds(google: GoogleNs, points: LatLng[], pad: number) {
  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLng = Infinity;
  let maxLng = -Infinity;
  for (const p of points) {
    minLat = Math.min(minLat, p.lat);
    maxLat = Math.max(maxLat, p.lat);
    minLng = Math.min(minLng, p.lng);
    maxLng = Math.max(maxLng, p.lng);
  }
  const dLat = (maxLat - minLat) * pad;
  const dLng = (maxLng - minLng) * pad;
  return {
    bounds: new google.maps.LatLngBounds(
      { lat: Math.max(-85, minLat - dLat), lng: minLng - dLng },
      { lat: Math.min(85, maxLat + dLat), lng: maxLng + dLng },
    ),
    samePoint: maxLat - minLat < 0.0002 && maxLng - minLng < 0.0002,
  };
}

/** fitBounds, then keep the zoom between minZoom and maxZoom once Google has settled. */
export function fitWithin(
  google: GoogleNs,
  map: GMap,
  bounds: unknown,
  { maxZoom, minZoom }: { maxZoom?: number; minZoom?: number },
) {
  google.maps.event.addListenerOnce(map, "idle", () => {
    const z = map.getZoom();
    if (typeof maxZoom === "number" && z > maxZoom) map.setZoom(maxZoom);
    else if (typeof minZoom === "number" && z < minZoom) map.setZoom(minZoom);
  });
  map.fitBounds(bounds, 0);
}

export function FitMapBounds({
  points,
  padding = 0.28,
  maxZoom = 13,
  minZoom,
  onCenter,
}: {
  points: LatLng[];
  padding?: number;
  maxZoom?: number;
  minZoom?: number;
  /** Recenter-only point when there are no bounds to fit. */
  onCenter?: LatLng & { zoom?: number };
}) {
  const ctx = useGoogleMap();
  const centerLat = onCenter?.lat;
  const centerLng = onCenter?.lng;
  const centerZoom = onCenter?.zoom;

  useEffect(() => {
    if (!ctx) return;
    const { map, google } = ctx;
    let raf = 0;
    let attempts = 0;
    const run = () => {
      attempts += 1;
      if (!mapHasSize(map) && attempts < 30) {
        raf = window.requestAnimationFrame(run);
        return;
      }
      const usable = points.filter(isUsableCoord);
      if (usable.length) {
        const { bounds, samePoint } = paddedBounds(google, usable, padding);
        if (samePoint || usable.length === 1) {
          map.setCenter(usable[0]);
          map.setZoom(Math.max(minZoom ?? 11, maxZoom ?? 13));
        } else {
          fitWithin(google, map, bounds, { maxZoom, minZoom });
        }
        return;
      }
      const center = { lat: centerLat ?? NaN, lng: centerLng ?? NaN };
      if (isUsableCoord(center)) {
        map.setCenter(center);
        map.setZoom(centerZoom ?? minZoom ?? Math.max(map.getZoom() ?? 11, 11));
      }
    };
    raf = window.requestAnimationFrame(run);
    return () => window.cancelAnimationFrame(raf);
  }, [ctx, points, padding, maxZoom, minZoom, centerLat, centerLng, centerZoom]);

  return null;
}

export function RecenterMap({ lat, lng, zoom }: { lat: number; lng: number; zoom?: number }) {
  const ctx = useGoogleMap();
  useEffect(() => {
    if (!ctx || !isUsableCoord({ lat, lng })) return;
    ctx.map.setCenter({ lat, lng });
    if (typeof zoom === "number") ctx.map.setZoom(zoom);
  }, [ctx, lat, lng, zoom]);
  return null;
}

/* ---------------------------------------------------------------- HTML overlays */

type OverlayInstance = {
  setMap: (map: GMap | null) => void;
  setPosition: (p: LatLng) => void;
  el: HTMLDivElement;
};

const overlayClasses = new WeakMap<object, new (pos: LatLng, el: HTMLDivElement, pane: string) => OverlayInstance>();

/** OverlayView that keeps a DOM element at a lat/lng (the element's own CSS sets its anchor). */
function overlayClass(google: GoogleNs) {
  const cached = overlayClasses.get(google);
  if (cached) return cached;
  class HtmlOverlay extends google.maps.OverlayView {
    position: LatLng;
    el: HTMLDivElement;
    pane: string;
    constructor(position: LatLng, el: HTMLDivElement, pane: string) {
      super();
      this.position = position;
      this.el = el;
      this.pane = pane;
    }
    onAdd() {
      this.getPanes()?.[this.pane]?.appendChild(this.el);
    }
    draw() {
      const projection = this.getProjection();
      if (!projection) return;
      const point = projection.fromLatLngToDivPixel(new google.maps.LatLng(this.position.lat, this.position.lng));
      if (!point) return;
      this.el.style.left = `${point.x}px`;
      this.el.style.top = `${point.y}px`;
    }
    onRemove() {
      this.el.remove();
    }
    setPosition(position: LatLng) {
      this.position = position;
      this.draw();
    }
  }
  overlayClasses.set(google, HtmlOverlay as never);
  return HtmlOverlay as never as new (pos: LatLng, el: HTMLDivElement, pane: string) => OverlayInstance;
}

/** One popup open at a time across all maps on the page. */
const popupClosers = new Set<() => void>();

export type MarkerAnchor = "bottom" | "center" | "point";

export type MapMarkerProps = {
  position: LatLng;
  /** Marker content as an HTML string (our pill / pin markup) … */
  html?: string;
  /** … or as React children. */
  children?: ReactNode;
  /** bottom = tip of the marker on the point (pills, pins); center; point = content positions itself. */
  anchor?: MarkerAnchor;
  /** Extra pixel shift [x, y] from the anchor (e.g. the worker pin's tip). */
  offset?: [number, number];
  zIndex?: number;
  /** false = purely decorative (no mouse events). */
  interactive?: boolean;
  onClick?: () => void;
  onMouseOver?: () => void;
  onMouseOut?: () => void;
  /** Small label on hover. */
  tooltip?: ReactNode;
  /** Card opened on click (closes on map click / ×). */
  popup?: ReactNode;
  /** Pixels between the marker point and the popup's bottom. */
  popupOffset?: number;
  title?: string;
};

export function MapMarker({
  position,
  html,
  children,
  anchor = "bottom",
  offset,
  zIndex = 0,
  interactive = true,
  onClick,
  onMouseOver,
  onMouseOut,
  tooltip,
  popup,
  popupOffset = 30,
  title,
}: MapMarkerProps) {
  const ctx = useGoogleMap();
  const [el, setEl] = useState<HTMLDivElement | null>(null);
  const [popupEl, setPopupEl] = useState<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(false);
  const overlayRef = useRef<OverlayInstance | null>(null);
  const popupRef = useRef<OverlayInstance | null>(null);
  const handlers = useRef({ onClick, onMouseOver, onMouseOut, hasPopup: Boolean(popup) });
  useEffect(() => {
    handlers.current = { onClick, onMouseOver, onMouseOut, hasPopup: Boolean(popup) };
  });
  /** Same element as `el`, for style updates (state values are not mutated). */
  const nodeRef = useRef<HTMLDivElement | null>(null);
  const offsetX = offset?.[0] ?? 0;
  const offsetY = offset?.[1] ?? 0;
  const lat = position.lat;
  const lng = position.lng;

  // Create the overlay once per map.
  useEffect(() => {
    if (!ctx) return;
    const node = document.createElement("div");
    node.className = "rs-gm-marker";
    node.style.position = "absolute";
    if (!interactive) node.style.pointerEvents = "none";
    const Overlay = overlayClass(ctx.google);
    const overlay = new Overlay({ lat, lng }, node, interactive ? "overlayMouseTarget" : "overlayLayer");
    overlay.setMap(ctx.map);
    overlayRef.current = overlay;
    nodeRef.current = node;
    // Stop clicks reaching the map (which closes popups).
    ctx.google.maps.OverlayView.preventMapHitsAndGesturesFrom?.(node);
    node.addEventListener("click", (event) => {
      event.stopPropagation();
      handlers.current.onClick?.();
      if (handlers.current.hasPopup) setOpen((value) => !value);
    });
    node.addEventListener("mouseenter", () => handlers.current.onMouseOver?.());
    node.addEventListener("mouseleave", () => handlers.current.onMouseOut?.());
    setEl(node);
    return () => {
      overlay.setMap(null);
      overlayRef.current = null;
      nodeRef.current = null;
      setEl(null);
    };
    // position / zIndex update below without re-creating.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ctx, interactive]);

  useEffect(() => {
    overlayRef.current?.setPosition({ lat, lng });
    popupRef.current?.setPosition({ lat, lng });
  }, [lat, lng]);

  const clickable = interactive && Boolean(onClick || popup);
  useEffect(() => {
    const node = nodeRef.current;
    if (!el || !node) return;
    const shift = offsetX || offsetY ? ` translate(${-offsetX}px, ${-offsetY}px)` : "";
    node.style.transform =
      (anchor === "bottom" ? "translate(-50%, -100%)" : anchor === "center" ? "translate(-50%, -50%)" : "") + shift;
    node.style.zIndex = String(zIndex + (open ? 2000 : 0));
    node.style.cursor = clickable ? "pointer" : "";
    if (title) node.title = title;
  }, [el, anchor, offsetX, offsetY, zIndex, open, clickable, title]);

  // Popup overlay (shown while open).
  useEffect(() => {
    if (!ctx || !open || !popup) return;
    const node = document.createElement("div");
    node.className = "rs-gm-popup";
    node.style.position = "absolute";
    node.style.transform = `translate(-50%, calc(-100% - ${popupOffset}px))`;
    node.style.zIndex = "3000";
    ctx.google.maps.OverlayView.preventMapHitsAndGesturesFrom?.(node);
    node.addEventListener("click", (event) => event.stopPropagation());
    const Overlay = overlayClass(ctx.google);
    const overlay = new Overlay({ lat, lng }, node, "floatPane");
    overlay.setMap(ctx.map);
    popupRef.current = overlay;
    setPopupEl(node);
    const close = () => setOpen(false);
    for (const other of [...popupClosers]) other();
    popupClosers.add(close);
    const mapClick = ctx.map.addListener("click", close);
    return () => {
      popupClosers.delete(close);
      mapClick.remove();
      overlay.setMap(null);
      popupRef.current = null;
      setPopupEl(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ctx, open, Boolean(popup), popupOffset]);

  const content = html ? <div dangerouslySetInnerHTML={{ __html: html }} /> : children;

  return (
    <>
      {el
        ? createPortal(
            <>
              {content}
              {tooltip ? <span className="rs-gm-tooltip">{tooltip}</span> : null}
            </>,
            el,
          )
        : null}
      {popupEl && popup
        ? createPortal(
            <div className="rs-gm-popup-card">
              <button type="button" className="rs-gm-popup-close" aria-label="Close" onClick={() => setOpen(false)}>
                ×
              </button>
              {popup}
            </div>,
            popupEl,
          )
        : null}
    </>
  );
}

/** Round dot with a pixel radius (route pings / clock events). */
export function MapCircleMarker({
  center,
  radius,
  color,
  fillColor,
  weight = 1.5,
  tooltip,
  zIndex,
}: {
  center: LatLng;
  radius: number;
  color: string;
  fillColor: string;
  weight?: number;
  tooltip?: ReactNode;
  zIndex?: number;
}) {
  const size = radius * 2;
  return (
    <MapMarker position={center} anchor="center" tooltip={tooltip} zIndex={zIndex}>
      <span
        style={{
          display: "block",
          width: size,
          height: size,
          borderRadius: 9999,
          background: fillColor,
          border: `${weight}px solid ${color}`,
          boxSizing: "content-box",
        }}
      />
    </MapMarker>
  );
}

/** Route line. `dashed` draws dashes (Google has no dashArray on polylines). */
export function MapPolyline({
  path,
  color,
  weight = 4,
  opacity = 1,
  dashed = false,
  zIndex,
}: {
  path: LatLng[];
  color: string;
  weight?: number;
  opacity?: number;
  dashed?: boolean;
  zIndex?: number;
}) {
  const ctx = useGoogleMap();
  useEffect(() => {
    if (!ctx || path.length < 2) return;
    const line = new ctx.google.maps.Polyline({
      map: ctx.map,
      path,
      strokeColor: color,
      strokeWeight: weight,
      strokeOpacity: dashed ? 0 : opacity,
      clickable: false,
      zIndex,
      icons: dashed
        ? [
            {
              icon: { path: "M 0,-1 0,1", strokeOpacity: opacity, strokeColor: color, scale: weight },
              offset: "0",
              repeat: `${weight * 4}px`,
            },
          ]
        : undefined,
    });
    return () => line.setMap(null);
  }, [ctx, path, color, weight, opacity, dashed, zIndex]);
  return null;
}
/* eslint-enable @typescript-eslint/no-explicit-any */
