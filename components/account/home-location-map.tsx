"use client";

/**
 * My home → "For your technician": the home on a Google map.
 * 1. A pin saved when the customer picked the address from Google → shown right away.
 * 2. No pin (older homes, or address typed by hand) → the address text is geocoded with the
 *    Maps JS Geocoder, loaded by the same loader and key as the map and the address fields
 *    (lib/google-maps.ts). Several forms of the address are tried (full, street + city,
 *    plus code + city, street) because a wrong state or zip can make the full text fail.
 *    If the Geocoder can't run, the Places proxy (/api/google-places) is tried instead.
 * One lookup per address per browser tab (sessionStorage). The pin found this way is not saved
 * to the home; it is saved when the customer picks the address in Edit.
 * Only when every try fails does it show "Map not available"; the reason goes to the dev console.
 */
import { useEffect, useState } from "react";
import { MapPinOff } from "lucide-react";
import { GoogleMap, MapMarker, RecenterMap, isUsableCoord, type LatLng } from "@/components/shared/google-map";
import { isGoogleMapsReady, loadGoogleMapsScript } from "@/lib/google-maps";
import { getGooglePlaceDetails, searchGoogleAddresses } from "@/lib/google-places";
import { cn } from "@/lib/utils";

// v2: earlier versions cached misses from a weaker lookup.
const CACHE_PREFIX = "rs-home-geo2:";
const HOME_PIN = `<div class="rs-pill is-active" style="white-space:nowrap">Home</div>`;
const PLUS_CODE = /^[23456789CFGHJMPQRVWX]{2,8}\+[23456789CFGHJMPQRVWX]{0,3}/i;

type Lookup = { query: string; point: LatLng | null; done: boolean };

function devWarn(...args: unknown[]) {
  if (process.env.NODE_ENV !== "production") console.warn("[My home map]", ...args);
}

function cached(query: string): LatLng | null | undefined {
  try {
    const raw = sessionStorage.getItem(CACHE_PREFIX + query);
    return raw === null ? undefined : (JSON.parse(raw) as LatLng | null);
  } catch {
    return undefined;
  }
}

/** Address forms to try, best first, without repeats. */
function candidates(full: string, street: string, city: string): string[] {
  const plus = street.match(PLUS_CODE)?.[0];
  const list = [full, [street, city].filter(Boolean).join(", "), plus && city ? `${plus} ${city}` : "", street];
  return [...new Set(list.map((item) => item.trim()).filter(Boolean))];
}

/** Maps JS Geocoder. Resolves null for "no match"; throws when the service itself fails. */
async function geocode(address: string): Promise<LatLng | null> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- google maps global
  const geocoder = new (window as any).google.maps.Geocoder();
  return new Promise((resolve, reject) => {
    geocoder.geocode(
      { address },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (results: any[] | null, status: string) => {
        if (status === "OK" && results?.length) {
          const location = results[0].geometry?.location;
          const point = location ? { lat: Number(location.lat()), lng: Number(location.lng()) } : null;
          resolve(point && isUsableCoord(point) ? point : null);
        } else if (status === "ZERO_RESULTS") {
          resolve(null);
        } else {
          reject(new Error(`Geocoder ${status}`));
        }
      },
    );
  });
}

/** Places proxy: autocomplete → details. */
async function viaPlaces(query: string, signal: AbortSignal): Promise<LatLng | null> {
  const [first] = await searchGoogleAddresses(query, signal);
  if (!first) return null;
  const place = await getGooglePlaceDetails(first.placeId, signal);
  const point = { lat: Number(place.latitude), lng: Number(place.longitude) };
  return place.latitude != null && place.longitude != null && isUsableCoord(point) ? point : null;
}

async function findHome(tries: string[], signal: AbortSignal): Promise<LatLng | null> {
  let geocoderOk = true;
  try {
    await loadGoogleMapsScript();
    if (!isGoogleMapsReady()) throw new Error("Google Maps script loaded without google.maps");
  } catch (error) {
    geocoderOk = false;
    devWarn("Maps JS not available, using the Places proxy.", error);
  }
  if (geocoderOk) {
    try {
      for (const query of tries) {
        if (signal.aborted) return null;
        const point = await geocode(query);
        if (point) return point;
      }
      devWarn("Geocoder found no match for", tries);
      return null;
    } catch (error) {
      devWarn("Geocoder failed, using the Places proxy.", error);
    }
  }
  let failed: unknown = null;
  for (const query of tries) {
    try {
      const point = await viaPlaces(query, signal);
      if (point) return point;
    } catch (error) {
      failed = error;
    }
  }
  // Every try broke (key, quota, network): throw so the miss is not cached.
  if (failed) throw failed;
  devWarn("Places found no match for", tries);
  return null;
}

export function HomeLocationMap({
  address,
  street = "",
  city = "",
  point: saved,
  className,
}: {
  address: string;
  street?: string;
  city?: string;
  point?: LatLng | null;
  className?: string;
}) {
  const pinned = saved && isUsableCoord(saved) ? saved : null;
  // A saved pin needs no lookup.
  const query = pinned ? "" : address.trim();
  const tries = query ? candidates(query, street, city) : [];
  const triesKey = tries.join("\n");
  const [lookup, setLookup] = useState<Lookup>({ query: "", point: null, done: false });

  useEffect(() => {
    if (!query) return;
    const hit = cached(query);
    const controller = new AbortController();
    const finish = (point: LatLng | null) => {
      if (controller.signal.aborted) return;
      setLookup({ query, point, done: true });
    };
    if (hit !== undefined) {
      queueMicrotask(() => finish(hit));
    } else {
      findHome(triesKey.split("\n"), controller.signal)
        .then((point) => {
          if (controller.signal.aborted) return;
          try {
            sessionStorage.setItem(CACHE_PREFIX + query, JSON.stringify(point));
          } catch {
            /* storage full or blocked: just look it up again next time */
          }
          finish(point);
        })
        // A network or key problem: show the message, but don't remember it.
        .catch((error) => {
          if (!controller.signal.aborted) devWarn("Map lookup failed.", error);
          finish(null);
        });
    }
    return () => controller.abort();
  }, [query, triesKey]);

  const current = pinned ? { point: pinned, done: true } : lookup.query === query ? lookup : { point: null, done: !query };
  const box = cn("rs-map relative h-56 overflow-hidden rounded-lg border border-input sm:h-64", className);

  if (!current.done) {
    return <div className={cn(box, "animate-pulse bg-muted/70")} aria-label="Loading map" />;
  }
  if (!current.point) {
    return (
      <div className={cn(box, "flex flex-col items-center justify-center gap-1.5 bg-muted/40 px-6 text-center")}>
        <MapPinOff className="size-5 text-muted-foreground" aria-hidden />
        <p className="text-sm font-medium text-foreground">Map not available</p>
        <p className="max-w-xs text-xs text-muted-foreground">
          {query ? "We couldn't find this address on the map. Click Edit and pick your address from the Google suggestions." : "Add the street address to see your home on the map."}
        </p>
      </div>
    );
  }
  const point = current.point;
  return (
    <div className={box}>
      <GoogleMap center={point} zoom={16} showZoom zoomPosition="bottomright">
        <RecenterMap lat={point.lat} lng={point.lng} zoom={16} />
        <MapMarker position={point} html={HOME_PIN} popup={<p className="text-xs text-muted-foreground">{address}</p>} />
      </GoogleMap>
    </div>
  );
}
