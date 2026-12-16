"use client";

/**
 * Single shared Google Places Autocomplete component.
 *
 * Uses AutocompleteService + PlacesService with a React-owned dropdown
 * (not Google's .pac-container) so suggestion clicks work inside Radix
 * dialogs / sheets everywhere in the app.
 */

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import { createPortal } from "react-dom";
import { Loader2, LocateFixed, MapPin, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  getGoogleMapsApiKey,
  isGoogleMapsReady,
  loadGoogleMapsScript,
} from "@/lib/google-maps";
import {
  placeAddressFromGooglePlace,
  reverseGeocodeCoordinates,
  type PlaceAddress,
} from "@/lib/google-places";
import { placeCityLabel } from "@/store/locationSlice";
import { cn } from "@/lib/utils";

export type { PlaceAddress };
/** @deprecated Prefer PlaceAddress — kept for existing call sites. */
export type MapboxAddress = PlaceAddress;


type GooglePlaceResult = {
  formatted_address?: string;
  name?: string;
  place_id?: string;
  address_components?: Array<{
    long_name?: string;
    short_name?: string;
    types?: string[];
  }>;
  geometry?: { location?: { lat: () => number; lng: () => number } };
};

type Prediction = {
  placeId: string;
  description: string;
  mainText: string;
  secondaryText: string;
};

type GoogleAutocompleteService = {
  getPlacePredictions: (
    request: { input: string; types?: string[] },
    callback: (
      predictions: Array<{
        description?: string;
        place_id?: string;
        types?: string[];
        structured_formatting?: {
          main_text?: string;
          secondary_text?: string;
        };
      }> | null,
      status: string,
    ) => void,
  ) => void;
};

type GooglePlacesService = {
  getDetails: (
    request: { placeId: string; fields: string[] },
    callback: (place: GooglePlaceResult | null, status: string) => void,
  ) => void;
};

export type GoogleAddressAutocompleteProps = {
  id?: string;
  name?: string;
  value: string;
  onChange: (value: string) => void;
  /** Parsed street / city / state / zip / lat / lng for the parent form. */
  onSelect: (address: PlaceAddress) => void;
  placeholder?: string;
  autoComplete?: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  inputClassName?: string;
  /** Hide helper/error text (e.g. compact search bars). */
  hideStatus?: boolean;
  /**
   * City / ZIP search fields: fill the input with "City, ST" (or ZIP),
   * not the street line.
   */
  preferCityDisplay?: boolean;
  /** Home search only: fill with "City, ZIP" instead of "City, ST". */
  preferCityZipDisplay?: boolean;
  /** Hide the "use current location" crosshair (e.g. inside the blocked-location dialog). */
  hideLocateButton?: boolean;
  /** Empty field on first show: fill it from the current location (only if location is not blocked). */
  autoLocate?: boolean;
  /**
   * After the × clear button empties the field (it always calls onChange("") first): e.g. drop the
   * location from the URL. The × shows whenever the field has a value.
   */
  onClear?: () => void;
  "aria-invalid"?: boolean;
};

const LOCATION_BLOCKED_MESSAGE =
  "Location permission is currently blocked. Please enable location access in your browser site settings, or search manually by entering your City or ZIP Code.";


/** True when the browser reports geolocation as already denied for this site. */
async function isGeolocationDenied(): Promise<boolean> {
  try {
    if (!navigator.permissions?.query) return false;
    const status = await navigator.permissions.query({ name: "geolocation" as PermissionName });
    return status.state === "denied";
  } catch {
    // Some browsers (older Safari) don't support querying geolocation; fall through.
    return false;
  }
}

/** Belt-and-braces: drop any business / point-of-interest prediction Google still returns. */
function isBusinessPrediction(types?: string[]): boolean {
  return Boolean(types?.some((type) => type === "establishment" || type === "point_of_interest"));
}

function streetDisplayFromParsed(parsed: PlaceAddress): string {
  return (
    parsed.streetAddress.trim() ||
    parsed.formattedAddress.split(",")[0]?.trim() ||
    ""
  );
}


/**
 * Shared Google address autocomplete.
 * Only handles Places selection + parsing; parent forms own City/State/ZIP UI.
 */
export function GoogleAddressAutocomplete({
  id,
  name,
  value,
  onChange,
  onSelect,
  placeholder = "Start typing a street address (number + street)…",
  autoComplete = "off",
  required,
  disabled,
  className,
  inputClassName,
  hideStatus = false,
  preferCityDisplay = false,
  preferCityZipDisplay = false,
  hideLocateButton = false,
  autoLocate = false,
  onClear,
  "aria-invalid": ariaInvalid,
}: GoogleAddressAutocompleteProps) {
  const listboxId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const sessionTokenRef = useRef<unknown>(null);
  const autocompleteServiceRef = useRef<GoogleAutocompleteService | null>(null);
  const placesServiceRef = useRef<GooglePlacesService | null>(null);
  const placesAttrRef = useRef<HTMLDivElement | null>(null);
  const predictionsTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const blurCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const selectingRef = useRef(false);
  const preferCityRef = useRef(preferCityDisplay);
  const preferCityZipRef = useRef(preferCityZipDisplay);
  const onChangeRef = useRef(onChange);
  const onSelectRef = useRef(onSelect);

  const [mapsReady, setMapsReady] = useState(false);
  const [locating, setLocating] = useState(false);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [suggestions, setSuggestions] = useState<Prediction[]>([]);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [menuStyle, setMenuStyle] = useState<CSSProperties>({});
  // Blocked geolocation: explain how to re-enable it and offer a manual City / ZIP search.
  const [locationBlocked, setLocationBlocked] = useState(false);
  const [manualLocation, setManualLocation] = useState("");

  preferCityRef.current = preferCityDisplay;
  preferCityZipRef.current = preferCityZipDisplay;
  onChangeRef.current = onChange;
  onSelectRef.current = onSelect;

  const updateMenuPosition = useCallback(() => {
    const input = inputRef.current;
    if (!input) return;
    const rect = input.getBoundingClientRect();
    setMenuStyle({
      position: "fixed",
      top: rect.bottom + 4,
      left: rect.left,
      width: Math.max(rect.width, 240),
      zIndex: 300000,
    });
  }, []);

  // Maps JS + Places (~380KB) loads on first intent (hover / touch / focus / locate),
  // not on mount — it sat on the homepage critical path for every visitor.
  const mapsRequestedRef = useRef(false);
  const unmountedRef = useRef(false);
  useEffect(() => {
    unmountedRef.current = false;
    if (!getGoogleMapsApiKey()) {
      setError("Google Places API key is not configured.");
    } else if (isGoogleMapsReady()) {
      setMapsReady(true);
    }
    return () => {
      unmountedRef.current = true;
    };
  }, []);

  const ensureMaps = useCallback((): Promise<void> => {
    if (mapsRequestedRef.current || !getGoogleMapsApiKey()) return loadGoogleMapsScript().catch(() => {});
    mapsRequestedRef.current = true;
    return loadGoogleMapsScript()
      .then(() => {
        if (!unmountedRef.current) setMapsReady(true);
      })
      .catch((err) => {
        mapsRequestedRef.current = false;
        if (!unmountedRef.current) {
          setError(err instanceof Error ? err.message : "Google Maps failed to load.");
        }
      });
  }, []);

  // Init Places services (no native Autocomplete widget / .pac-container).
  useEffect(() => {
    if (!mapsReady) return;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const googleMaps = (window as any).google?.maps;
    if (!googleMaps?.places) return;

    if (!autocompleteServiceRef.current && googleMaps.places.AutocompleteService) {
      autocompleteServiceRef.current =
        new googleMaps.places.AutocompleteService() as GoogleAutocompleteService;
    }

    if (!placesServiceRef.current && googleMaps.places.PlacesService) {
      if (!placesAttrRef.current) {
        const el = document.createElement("div");
        el.setAttribute("aria-hidden", "true");
        el.style.display = "none";
        document.body.appendChild(el);
        placesAttrRef.current = el;
      }
      placesServiceRef.current = new googleMaps.places.PlacesService(
        placesAttrRef.current,
      ) as GooglePlacesService;
    }

    if (googleMaps.places.AutocompleteSessionToken) {
      sessionTokenRef.current = new googleMaps.places.AutocompleteSessionToken();
    }

    return () => {
      if (placesAttrRef.current?.parentNode) {
        placesAttrRef.current.parentNode.removeChild(placesAttrRef.current);
        placesAttrRef.current = null;
      }
      placesServiceRef.current = null;
      autocompleteServiceRef.current = null;
    };
  }, [mapsReady]);

  // Typed before Maps finished loading → show suggestions as soon as it's ready.
  useEffect(() => {
    if (!mapsReady || document.activeElement !== inputRef.current) return;
    if (value.trim().length >= 2) fetchSuggestions(value);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only on the ready transition
  }, [mapsReady]);

  useEffect(() => {
    return () => {
      if (predictionsTimerRef.current) clearTimeout(predictionsTimerRef.current);
      if (blurCloseTimerRef.current) clearTimeout(blurCloseTimerRef.current);
    };
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    updateMenuPosition();
    const onReposition = () => updateMenuPosition();
    window.addEventListener("resize", onReposition);
    window.addEventListener("scroll", onReposition, true);
    return () => {
      window.removeEventListener("resize", onReposition);
      window.removeEventListener("scroll", onReposition, true);
    };
  }, [open, suggestions.length, updateMenuPosition]);

  // Close when interacting outside input + menu. Selection itself is handled on
  // the option's pointerdown — preventDefault there suppresses the later click
  // event, so we must not rely on click for choosing a suggestion.
  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (rootRef.current?.contains(target)) return;
      const menu = document.getElementById(listboxId);
      if (menu?.contains(target)) {
        if (blurCloseTimerRef.current) {
          clearTimeout(blurCloseTimerRef.current);
          blurCloseTimerRef.current = null;
        }
        return;
      }
      setOpen(false);
      setActiveIndex(-1);
    }
    document.addEventListener("pointerdown", onPointerDown, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
    };
  }, [open, listboxId]);

  // Keep the portaled menu interactive inside Radix dialogs (body can get
  // pointer-events:none / inert while the modal is open).
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    let raf = 0;
    const unlock = () => {
      if (cancelled) return;
      const menu = document.getElementById(listboxId);
      if (menu) {
        menu.removeAttribute("inert");
        menu.removeAttribute("aria-hidden");
        if (menu.style.pointerEvents !== "auto") {
          menu.style.pointerEvents = "auto";
        }
      }
      raf = window.requestAnimationFrame(unlock);
    };
    raf = window.requestAnimationFrame(unlock);
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(raf);
    };
  }, [open, listboxId]);

  function displayFromParsed(parsed: PlaceAddress): string {
    const streetLine = streetDisplayFromParsed(parsed);
    if (preferCityZipRef.current) {
      const cityZip = [parsed.city, parsed.zipCode].filter(Boolean).join(", ");
      return (
        cityZip ||
        placeCityLabel(parsed) ||
        streetLine ||
        parsed.formattedAddress
      );
    }
    if (preferCityRef.current) {
      return (
        placeCityLabel(parsed) ||
        [parsed.city, parsed.state].filter(Boolean).join(", ") ||
        streetLine ||
        parsed.formattedAddress
      );
    }
    return streetLine;
  }

  function applyResolvedAddress(address: PlaceAddress) {
    const display = displayFromParsed(address);
    if (inputRef.current) inputRef.current.value = display;
    onChangeRef.current(display);

    const payload: PlaceAddress = {
      ...address,
      streetAddress: address.streetAddress.trim() || streetDisplayFromParsed(address),
    };
    onSelectRef.current(payload);

    setOpen(false);
    setSuggestions([]);
    setActiveIndex(-1);
    setError(
      address.zipCode
        ? null
        : "No postal code found for this place — please enter it manually if needed.",
    );
  }

  function fetchSuggestions(query: string) {
    const service = autocompleteServiceRef.current;
    const trimmed = query.trim();
    if (!service || trimmed.length < 2) {
      setSuggestions([]);
      setOpen(false);
      setLoadingSuggestions(false);
      return;
    }

    setLoadingSuggestions(true);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const request: any = {
      input: trimmed,
      // Never suggest businesses / clinics / offices. City & ZIP search fields get regions only
      // (cities, ZIPs, states, neighborhoods); street-address fields get addresses only.
      types: preferCityRef.current || preferCityZipRef.current ? ["(regions)"] : ["geocode"],
    };
    if (sessionTokenRef.current) {
      request.sessionToken = sessionTokenRef.current;
    }

    service.getPlacePredictions(request, (predictions, status) => {
      setLoadingSuggestions(false);
      if (status !== "OK" || !predictions?.length) {
        setSuggestions([]);
        setOpen(trimmed.length >= 2);
        setActiveIndex(-1);
        return;
      }

      const next = predictions
        .filter((item) => !isBusinessPrediction(item.types))
        .map((item) => ({
          placeId: String(item.place_id || "").trim(),
          description: String(item.description || "").trim(),
          mainText: String(item.structured_formatting?.main_text || item.description || "").trim(),
          secondaryText: String(item.structured_formatting?.secondary_text || "").trim(),
        }))
        .filter((item) => item.placeId);

      setSuggestions(next);
      setOpen(next.length > 0);
      setActiveIndex(next.length ? 0 : -1);
      updateMenuPosition();
    });
  }

  function handleInputChange(next: string) {
    onChange(next);
    setError(null);

    if (predictionsTimerRef.current) clearTimeout(predictionsTimerRef.current);
    predictionsTimerRef.current = setTimeout(() => {
      fetchSuggestions(next);
    }, 220);
  }

  /** × button: empty the field and the suggestions at once (no blur / outside click needed). */
  function clearValue() {
    if (predictionsTimerRef.current) clearTimeout(predictionsTimerRef.current);
    if (blurCloseTimerRef.current) clearTimeout(blurCloseTimerRef.current);
    setSuggestions([]);
    setOpen(false);
    setActiveIndex(-1);
    setError(null);
    onChange("");
    onClear?.();
    inputRef.current?.focus();
  }

  async function selectPrediction(prediction: Prediction) {
    if (!prediction.placeId || selectingRef.current || selecting) return;
    selectingRef.current = true;
    if (blurCloseTimerRef.current) {
      clearTimeout(blurCloseTimerRef.current);
      blurCloseTimerRef.current = null;
    }
    setSelecting(true);
    setError(null);

    try {
      const place = await new Promise<GooglePlaceResult>((resolve, reject) => {
        const service = placesServiceRef.current;
        if (!service) {
          reject(new Error("Places service is not ready."));
          return;
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const request: any = {
          placeId: prediction.placeId,
          fields: [
            "formatted_address",
            "address_components",
            "geometry",
            "name",
            "place_id",
          ],
        };
        if (sessionTokenRef.current) {
          request.sessionToken = sessionTokenRef.current;
        }
        service.getDetails(request, (result, status) => {
          if (status === "OK" && result) resolve(result);
          else reject(new Error(`Could not load place details (${status}).`));
        });
      });

      // Refresh session token after a successful details fetch.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const googleMaps = (window as any).google?.maps;
      if (googleMaps?.places?.AutocompleteSessionToken) {
        sessionTokenRef.current = new googleMaps.places.AutocompleteSessionToken();
      }

      const parsed = placeAddressFromGooglePlace(place);
      if (!parsed) {
        setError("Could not read that place — try another suggestion.");
        return;
      }
      applyResolvedAddress(parsed);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Could not select that address.";
      setError(message);
    } finally {
      selectingRef.current = false;
      setSelecting(false);
    }
  }

  // Once, on first show: an empty field starts from where the user is. A blocked or unsupported
  // location stays quiet here (the crosshair button still explains it).
  const autoLocateRef = useRef(autoLocate && !value.trim() && !disabled);
  useEffect(() => {
    if (!autoLocateRef.current) return;
    autoLocateRef.current = false;
    void (async () => {
      if (!navigator.geolocation || (await isGeolocationDenied())) return;
      await locateCurrentPosition();
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once on mount
  }, []);

  async function locateCurrentPosition() {
    if (!navigator.geolocation) {
      setError("Geolocation is not supported in this browser.");
      return;
    }

    setError(null);
    setOpen(false);

    // A previously dismissed / blocked prompt never reappears, so the click would
    // otherwise do nothing — show the dialog instead.
    if (await isGeolocationDenied()) {
      setManualLocation("");
      setLocationBlocked(true);
      return;
    }

    setLocating(true);
    // Start Maps in parallel with the GPS prompt so reverse-geocoding is ready after it.
    const mapsLoading = ensureMaps();

    try {
      const position = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 12_000,
          maximumAge: 60_000,
        });
      });

      const { latitude, longitude } = position.coords;
      await mapsLoading;

      if (isGoogleMapsReady()) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const geocoder = new (window as any).google.maps.Geocoder();
        const response = await new Promise<{
          results?: Array<{
            formatted_address?: string;
            name?: string;
            address_components?: GooglePlaceResult["address_components"];
            types?: string[];
            geometry?: {
              location?: { lat: () => number; lng: () => number };
              location_type?: string;
            };
          }>;
        }>((resolve, reject) => {
          geocoder.geocode(
            { location: { lat: latitude, lng: longitude } },
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            (results: any, status: string) => {
              if (status === "OK" && results?.length) resolve({ results });
              else reject(new Error("Could not resolve current location."));
            },
          );
        });

        const results = response.results ?? [];
        const picked =
          results.find((item) => item.geometry?.location_type === "ROOFTOP") ??
          // A plus code ("C422+752") is no street address: take the nearest real one when Google has it.
          results.find((item) => !item.types?.includes("plus_code")) ??
          results[0];
        const parsed = placeAddressFromGooglePlace({
          formatted_address: picked?.formatted_address,
          name: picked?.name,
          address_components: picked?.address_components,
          geometry: {
            location: {
              lat: () => latitude,
              lng: () => longitude,
            },
          },
        });
        if (!parsed) throw new Error("Could not resolve current location.");
        applyResolvedAddress(parsed);
      } else {
        const address = await reverseGeocodeCoordinates(latitude, longitude);
        applyResolvedAddress(address);
      }
    } catch (err) {
      if (
        err &&
        typeof err === "object" &&
        "code" in err &&
        (err as GeolocationPositionError).code === (err as GeolocationPositionError).PERMISSION_DENIED
      ) {
        setManualLocation("");
        setLocationBlocked(true);
        return;
      }
      const message =
        err && typeof err === "object" && "code" in err
          ? (err as GeolocationPositionError).code === 1
            ? "Location permission denied. Allow location access and try again."
            : (err as GeolocationPositionError).code === 3
              ? "Timed out while getting your location. Try again."
              : "Could not get your current location."
          : err instanceof Error
            ? err.message
            : "Could not get your current location.";
      setError(message);
    } finally {
      setLocating(false);
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (!open || !suggestions.length) {
      if (event.key === "Escape") setOpen(false);
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((index) => (index + 1) % suggestions.length);
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) =>
        index <= 0 ? suggestions.length - 1 : index - 1,
      );
      return;
    }
    if (event.key === "Enter" && activeIndex >= 0 && suggestions[activeIndex]) {
      event.preventDefault();
      void selectPrediction(suggestions[activeIndex]);
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
      setActiveIndex(-1);
    }
  }

  const menu =
    open && typeof document !== "undefined"
      ? createPortal(
          <div
            id={listboxId}
            role="listbox"
            data-google-address-menu="true"
            style={menuStyle}
            className="overflow-hidden rounded-lg border border-input bg-popover text-popover-foreground shadow-lg"
            onMouseDown={(event) => {
              // Keep input focus so blur doesn't close the menu mid-select.
              event.preventDefault();
            }}
          >
            {loadingSuggestions && !suggestions.length ? (
              <div className="flex items-center gap-2 px-3 py-2.5 text-xs text-muted-foreground">
                <Loader2 className="size-3.5 animate-spin" />
                Searching addresses…
              </div>
            ) : null}

            {suggestions.map((item, index) => {
              const active = index === activeIndex;
              return (
                <button
                  key={item.placeId}
                  type="button"
                  role="option"
                  aria-selected={active}
                  data-place-id={item.placeId}
                  className={cn(
                    "flex w-full cursor-pointer items-start gap-2 px-3 py-2.5 text-left text-sm transition-colors",
                    active ? "bg-muted" : "hover:bg-muted/70",
                  )}
                  onMouseEnter={() => setActiveIndex(index)}
                  onPointerDown={(event) => {
                    // preventDefault keeps focus on the input (no blur), but that
                    // also suppresses the subsequent click — select here instead.
                    event.preventDefault();
                    event.stopPropagation();
                    if (blurCloseTimerRef.current) {
                      clearTimeout(blurCloseTimerRef.current);
                      blurCloseTimerRef.current = null;
                    }
                    void selectPrediction(item);
                  }}
                >
                  <MapPin className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                  <span className="min-w-0 leading-snug">
                    <span className="block font-medium text-foreground">
                      {item.mainText}
                    </span>
                    {item.secondaryText ? (
                      <span className="block text-xs text-muted-foreground">
                        {item.secondaryText}
                      </span>
                    ) : null}
                  </span>
                </button>
              );
            })}

            {!loadingSuggestions && suggestions.length === 0 ? (
              <div className="px-3 py-2.5 text-xs text-muted-foreground">
                No matching addresses. Try a fuller street address.
              </div>
            ) : null}

            <div className="border-t border-input px-3 py-1.5 text-[10px] text-muted-foreground">
              Address suggestions powered by Google
            </div>
          </div>,
          document.body,
        )
      : null;

  return (
    <div
      ref={rootRef}
      className={cn("relative", className)}
      onPointerEnter={() => void ensureMaps()}
      onPointerDown={() => void ensureMaps()}
      onFocusCapture={() => void ensureMaps()}
    >
      <div className="relative">
        <MapPin
          className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          ref={inputRef}
          id={id}
          name={name}
          value={value}
          onChange={(event) => handleInputChange(event.target.value)}
          onFocus={() => {
            if (blurCloseTimerRef.current) {
              clearTimeout(blurCloseTimerRef.current);
              blurCloseTimerRef.current = null;
            }
            if (value.trim().length >= 2) {
              fetchSuggestions(value);
            }
          }}
          onBlur={() => {
            blurCloseTimerRef.current = setTimeout(() => {
              setOpen(false);
              setActiveIndex(-1);
            }, 260);
          }}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
          autoComplete={autoComplete || "off"}
          required={required}
          disabled={disabled || locating || selecting}
          aria-invalid={ariaInvalid || undefined}
          aria-autocomplete="list"
          aria-controls={listboxId}
          aria-expanded={open}
          role="combobox"
          className={cn(value && !disabled ? (hideLocateButton ? "pr-10" : "pr-16") : "pr-10", "pl-8", inputClassName)}
        />
        {value && !disabled && !locating && !selecting ? (
          // Clear (×): type="button" (never submits the form); pointer-down is kept from the input so
          // its blur timer / suggestion menu and the crosshair beside it are not triggered.
          <button
            type="button"
            className={cn(
              "absolute top-1/2 inline-flex size-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
              hideLocateButton ? "right-2" : "right-9",
            )}
            title="Clear"
            aria-label="Clear location"
            onPointerDown={(event) => {
              event.preventDefault();
              event.stopPropagation();
            }}
            onMouseDown={(event) => event.preventDefault()}
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              clearValue();
            }}
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        ) : null}
        {locating || selecting ? (
          <Loader2
            className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 animate-spin text-muted-foreground"
            aria-hidden="true"
          />
        ) : hideLocateButton ? null : (
          <button
            type="button"
            className="absolute top-1/2 right-1.5 inline-flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-50"
            title="Use current location"
            aria-label="Use current location"
            disabled={disabled}
            onClick={() => void locateCurrentPosition()}
          >
            <LocateFixed className="size-4" />
          </button>
        )}
      </div>

      {menu}

      {!hideStatus && error ? (
        <p className="mt-1.5 text-xs text-muted-foreground" role="status">
          {error}
        </p>
      ) : null}

      <Dialog open={locationBlocked} onOpenChange={setLocationBlocked}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <MapPin className="size-4 text-primary" aria-hidden="true" />
              Location access is blocked
            </DialogTitle>
            <DialogDescription>{LOCATION_BLOCKED_MESSAGE}</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-1.5 py-3">
            {/* Same Google autocomplete as the search bar: pick a suggestion to set the location. */}
            <GoogleAddressAutocomplete
              id={`${listboxId}-manual-location`}
              value={manualLocation}
              onChange={setManualLocation}
              onSelect={(address) => {
                setLocationBlocked(false);
                applyResolvedAddress(address);
              }}
              placeholder="City / ZIP Code"
              preferCityDisplay
              preferCityZipDisplay={preferCityZipDisplay}
              hideLocateButton
              hideStatus
            />
            <p className="text-xs text-muted-foreground">Start typing, then pick your city or ZIP Code from the list.</p>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setLocationBlocked(false)}>
              Close
            </Button>
            <Button
              type="button"
              onClick={() => {
                // After the customer re-enables it in site settings.
                setLocationBlocked(false);
                void locateCurrentPosition();
              }}
            >
              <LocateFixed className="size-4" aria-hidden="true" />
              Try again
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** Alias used by existing call sites — same component. */
export const AddressAutocomplete = GoogleAddressAutocomplete;
