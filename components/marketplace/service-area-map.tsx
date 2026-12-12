"use client";

import { useMemo } from "react";
import { GoogleMap, MapMarker } from "@/components/shared/google-map";
import {
  getServiceAreaPoints,
  selectFitBoundsPoints,
  getPrimaryServiceAreaCluster,
} from "@/lib/data/provider-media";
import { formatLocation } from "@/lib/format";
import type { Provider } from "@/lib/types";

function escapeHtml(text: string) {
  return text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
}

/** Pill marker: "Office" (highlighted) or a served city name. */
function areaPill(label: string, office = false) {
  return `<div class="rs-pill${office ? " is-active" : ""}" style="white-space:nowrap">${escapeHtml(label)}</div>`;
}

export function ServiceAreaMap({ provider }: { provider: Provider }) {
  const points = useMemo(() => getServiceAreaPoints(provider), [provider]);
  const officePoint = useMemo(
    () => ({ lat: provider.lat, lng: provider.lng }),
    [provider.lat, provider.lng],
  );

  const fitBoundsPoints = useMemo(
    () => selectFitBoundsPoints(points, officePoint),
    [points, officePoint],
  );

  const defaultCenter = useMemo<[number, number]>(() => {
    const primaryCluster = getPrimaryServiceAreaCluster(points);
    const refPoints = primaryCluster.length ? primaryCluster : points;
    if (refPoints.length) {
      let latSum = 0;
      let lngSum = 0;
      for (const p of refPoints) {
        latSum += p.lat;
        lngSum += p.lng;
      }
      return [latSum / refPoints.length, lngSum / refPoints.length];
    }
    return [provider.lat, provider.lng];
  }, [points, provider.lat, provider.lng]);

  return (
    <div className="rs-map h-80 overflow-hidden rounded-xl border border-input">
      <GoogleMap
        center={defaultCenter}
        zoom={12}
        fitBoundsPoints={fitBoundsPoints}
        fitBoundsPadding={0.28}
        fitBoundsMaxZoom={13}
        fitBoundsMinZoom={10}
      >
        {points.map((point) => (
          <MapMarker
            key={point.id || `${point.zip}-${point.lat}-${point.lng}`}
            position={{ lat: point.lat, lng: point.lng }}
            html={areaPill(point.name)}
            popup={<p className="text-sm font-medium">Serves {point.name}</p>}
          />
        ))}
        <MapMarker
          position={{ lat: provider.lat, lng: provider.lng }}
          html={areaPill("Office", true)}
          zIndex={100}
          popup={
            <>
              <p className="text-sm font-semibold">{provider.companyName}</p>
              <p className="text-xs text-muted-foreground">
                {formatLocation(provider.city, provider.state)}
              </p>
            </>
          }
        />
      </GoogleMap>
    </div>
  );
}
