"use client";

import { useEffect, useMemo, useState } from "react";
import { getFastPosition } from "@/lib/location-cache";

export type DistanceOrigin = { lat: number; lng: number };

type LocationLike = {
  city: string;
  zip: string;
  latitude: number | null;
  longitude: number | null;
};

/** Browser position farther than this from the listed Pros is ignored (a visitor abroad saw "7,845 mi"). */
const MAX_BROWSER_ORIGIN_MILES = 250;

function milesBetween(a: DistanceOrigin, b: DistanceOrigin) {
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const h =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 3958.8 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}

const isCoord = (lat: number | null | undefined, lng: number | null | undefined) =>
  lat != null && lng != null && Number.isFinite(lat) && Number.isFinite(lng) && !(lat === 0 && lng === 0);

/**
 * The browser's position, only when the visitor has already allowed location for this site:
 * it never triggers a permission prompt (the Find a Professional page must not ask on load).
 */
function useGrantedPosition(): DistanceOrigin | null {
  const [position, setPosition] = useState<DistanceOrigin | null>(null);
  useEffect(() => {
    let cancelled = false;
    if (typeof navigator === "undefined" || !navigator.permissions?.query) return;
    navigator.permissions
      .query({ name: "geolocation" as PermissionName })
      .then((status) => {
        if (cancelled || status.state !== "granted") return;
        return getFastPosition(10 * 60_000).then((fix) => {
          if (!cancelled) setPosition({ lat: fix.lat, lng: fix.lng });
        });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);
  return position;
}

/**
 * Reference point for "X.X mi away" on Pro cards, first available of:
 * 1. a searched city / ZIP (or a picked / detected point) — the location's coordinates;
 * 2. the browser's position, when location permission was already granted and it is within
 *    MAX_BROWSER_ORIGIN_MILES of the listed Pros;
 * 3. a searched state's coordinates;
 * 4. the map centre — the middle of the listed Pros (`fallbackPoints`).
 */
export function useDistanceOrigin(
  location: LocationLike,
  fallbackPoints: { lat: number; lng: number }[] = [],
): DistanceOrigin | null {
  const granted = useGrantedPosition();
  const { city, zip, latitude, longitude } = location;
  const centre = useMemo(() => {
    const points = fallbackPoints.filter((point) => isCoord(point.lat, point.lng));
    if (!points.length) return null;
    return {
      lat: points.reduce((sum, point) => sum + point.lat, 0) / points.length,
      lng: points.reduce((sum, point) => sum + point.lng, 0) / points.length,
    };
  }, [fallbackPoints]);

  return useMemo(() => {
    const hasCoords = isCoord(latitude, longitude);
    const pointSearch = hasCoords && Boolean(city.trim() || zip.trim());
    if (pointSearch) return { lat: latitude as number, lng: longitude as number };
    if (granted && (!centre || milesBetween(granted, centre) <= MAX_BROWSER_ORIGIN_MILES)) return granted;
    if (hasCoords) return { lat: latitude as number, lng: longitude as number };
    return centre;
  }, [centre, city, granted, latitude, longitude, zip]);
}
