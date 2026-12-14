import {
  createAsyncThunk,
  createSlice,
  type PayloadAction,
} from "@reduxjs/toolkit";
import {
  reverseGeocodeCoordinates,
  type PlaceAddress,
} from "@/lib/google-places";
import { normalizeUsStateCode, usStateName } from "@/lib/data/us-states";

export type CustomerLocation = {
  address: string;
  zip: string;
  city: string;
  state: string;
  country: string;
  latitude: number | null;
  longitude: number | null;
};

type LocationState = CustomerLocation & {
  /** True after an auto-detect attempt finishes (success or failure). */
  detectAttempted: boolean;
  detecting: boolean;
  detectError: string | null;
  /**
   * Set by a location landing page (/locations/[state]/[city]): the route's City + State wins,
   * so a browser-location lookup that finishes late must not replace it. Any change the
   * user makes clears it.
   */
  routePinned: boolean;
};

const emptyLocation: CustomerLocation = {
  address: "",
  zip: "",
  city: "",
  state: "",
  country: "",
  latitude: null,
  longitude: null,
};

const initialState: LocationState = {
  ...emptyLocation,
  detectAttempted: false,
  detecting: false,
  detectError: null,
  routePinned: false,
};

export function locationFromPlace(place: PlaceAddress): CustomerLocation {
  const cityLabel = [place.city, place.state].filter(Boolean).join(", ").trim();
  return {
    // Structured street for booking address fields; city search UIs use locationDisplayLabel.
    address: place.streetAddress || place.formattedAddress || cityLabel || "",
    zip: place.zipCode || "",
    city: place.city || "",
    state: normalizeUsStateCode(place.state) || place.state || "",
    country: place.country || "",
    latitude: place.latitude,
    longitude: place.longitude,
  };
}

/** Preferred label for city/ZIP search UI — never a full street address. */
export function locationDisplayLabel(location: CustomerLocation): string {
  const city = location.city.split(",")[0]?.trim() ?? "";
  const state = location.state.trim();
  if (city && !/^\d{5}$/.test(city)) {
    return state ? `${city}, ${state}` : city;
  }
  if (location.zip.trim()) return location.zip.trim();

  // Fallback: city-like address (no leading street number).
  const address = location.address.trim();
  if (address && !/^\d/.test(address)) {
    const parts = address.split(",").map((part) => part.trim()).filter(Boolean);
    if (parts.length >= 2) return `${parts[0]}, ${parts[1]}`;
    return parts[0] || "";
  }
  return "";
}

/** Home search only: show City + ZIP (not street / not City, ST). */
export function locationCityZipLabel(location: CustomerLocation): string {
  const city = location.city.split(",")[0]?.trim() ?? "";
  const zip = location.zip.trim();
  if (city && !/^\d{5}$/.test(city) && zip) return `${city}, ${zip}`;
  if (city && !/^\d{5}$/.test(city)) return city;
  if (zip) return zip;
  return locationDisplayLabel(location);
}

/** City/ZIP label from a resolved place (main search / geo detect). */
export function placeCityLabel(place: PlaceAddress): string {
  const city = place.city.trim();
  const state = place.state.trim();
  if (city && state) return `${city}, ${state}`;
  if (city) return city;
  if (place.zipCode.trim()) return place.zipCode.trim();
  const formatted = place.formattedAddress.trim();
  if (formatted && !/^\d/.test(formatted)) {
    const parts = formatted.split(",").map((part) => part.trim()).filter(Boolean);
    if (parts.length >= 2) return `${parts[0]}, ${parts[1]}`;
    return parts[0] || "";
  }
  return place.zipCode.trim() || "";
}

/** True when location is a selected/hydrated place (not mid-typing draft). */
export function isCommittedLocation(location: CustomerLocation): boolean {
  const hasZip = Boolean(location.zip.trim());
  const hasCity = Boolean(location.city.trim());
  const hasCoords =
    location.latitude != null &&
    location.longitude != null &&
    Number.isFinite(location.latitude) &&
    Number.isFinite(location.longitude);
  return hasZip || hasCity || hasCoords;
}

/**
 * Location is usable for Fixed Services / directory API calls: a state (alone = the whole
 * state), City + State, a ZIP or lat/lng. A city without its state is not enough.
 */
export function hasServiceGeoLocation(location: CustomerLocation): boolean {
  if (location.state.trim()) return true;
  const hasZip = Boolean(location.zip.trim());
  const hasCoords =
    location.latitude != null &&
    location.longitude != null &&
    Number.isFinite(location.latitude) &&
    Number.isFinite(location.longitude);
  return hasZip || hasCoords;
}

/**
 * The searched place for "Serves …" on result cards: "Denver, CO", or "Alabama" for a
 * whole state. "" when no state is set (no City + State filter is active).
 */
export function locationServesLabel(location: CustomerLocation): string {
  const state = location.state.trim();
  if (!state) return "";
  const code = normalizeUsStateCode(state) || state;
  const city = location.city.trim();
  return city ? `${city}, ${code}` : usStateName(code) || state;
}

export function hasLocation(location: CustomerLocation): boolean {
  return Boolean(
    location.address.trim() ||
      location.city.trim() ||
      location.zip.trim() ||
      (location.latitude != null && location.longitude != null),
  );
}

/**
 * How long customer listings wait for location detection before loading all areas
 * (the local results replace them when the location arrives).
 */
export const LOCATION_WAIT_MS = 1200;

function getCurrentPosition(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("Geolocation is not supported in this browser."));
      return;
    }
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: false,
      timeout: 8000,
      maximumAge: 600_000,
    });
  });
}

/**
 * Resolve the browser's current position into a structured location.
 * Skips work when a location is already selected.
 */
export const detectCurrentLocation = createAsyncThunk<
  CustomerLocation,
  void,
  { rejectValue: string; state: { location: LocationState } }
>("location/detectCurrent", async (_, { getState, rejectWithValue }) => {
  const current = getState().location;
  if (hasLocation(current)) {
    return {
      address: current.address,
      zip: current.zip,
      city: current.city,
      state: current.state,
      country: current.country,
      latitude: current.latitude,
      longitude: current.longitude,
    };
  }

  try {
    const position = await getCurrentPosition();
    const place = await reverseGeocodeCoordinates(
      position.coords.latitude,
      position.coords.longitude,
    );
    return locationFromPlace(place);
  } catch (err) {
    const message =
      err && typeof err === "object" && "code" in err
        ? (err as GeolocationPositionError).code === 1
          ? "Location permission denied."
          : (err as GeolocationPositionError).code === 3
            ? "Timed out while getting your location."
            : "Could not get your current location."
        : err instanceof Error
          ? err.message
          : "Could not get your current location.";
    return rejectWithValue(message);
  }
});

const locationSlice = createSlice({
  name: "location",
  initialState,
  reducers: {
    setLocation(state, action: PayloadAction<CustomerLocation>) {
      const next = action.payload;
      state.address = next.address;
      state.zip = next.zip;
      state.city = next.city;
      state.state = next.state;
      state.country = next.country;
      state.latitude = next.latitude;
      state.longitude = next.longitude;
      state.detectError = null;
      state.routePinned = false;
    },
    setLocationFromPlace(state, action: PayloadAction<PlaceAddress>) {
      const next = locationFromPlace(action.payload);
      state.address = next.address;
      state.zip = next.zip;
      state.city = next.city;
      state.state = next.state;
      state.country = next.country;
      state.latitude = next.latitude;
      state.longitude = next.longitude;
      state.detectAttempted = true;
      state.detectError = null;
      state.routePinned = false;
    },
    /** Keep the input controlled while the user types (before a place is selected). */
    setLocationAddress(state, action: PayloadAction<string>) {
      const next = action.payload;
      state.address = next;
      // Typing/editing invalidates structured fields until a place is selected.
      // Prevents sending a previous zip/lat/lng with a newly typed address.
      state.zip = "";
      state.city = "";
      state.state = "";
      state.country = "";
      state.latitude = null;
      state.longitude = null;
      state.routePinned = false;
    },
    /**
     * A location landing page sets its own City + State (e.g. "Mobile, AL"), replacing any
     * saved, typed or browser-detected place, and stops a pending browser lookup from
     * overwriting it.
     */
    setRouteLocation(state, action: PayloadAction<{ city: string; state: string }>) {
      const city = action.payload.city.trim();
      const region =
        normalizeUsStateCode(action.payload.state) || action.payload.state.trim();
      if (!region) return;
      state.address = city ? `${city}, ${region}` : usStateName(region) || region;
      state.city = city;
      state.state = region;
      state.zip = "";
      state.country = "";
      state.latitude = null;
      state.longitude = null;
      state.detectAttempted = true;
      state.detectError = null;
      state.routePinned = true;
    },
    /** Partial hydrate from URL/search defaults when Redux is still empty. */
    hydrateLocationIfEmpty(
      state,
      action: PayloadAction<{ address?: string; city?: string; state?: string; zip?: string }>,
    ) {
      if (hasLocation(state)) return;
      const address = action.payload.address?.trim() ?? "";
      let city = action.payload.city?.trim() ?? "";
      let region = normalizeUsStateCode(action.payload.state) || action.payload.state?.trim() || "";
      const zip = action.payload.zip?.trim() ?? "";
      if (!address && !city && !region && !zip) return;
      // A whole-state search ("Colorado" from ?state=CO, a landing link, …) is state-only: the city
      // must stay empty. Previous: city fell back to the address, so a refresh of
      // /find-a-professional?state=CO searched city=Colorado&state=CO and found nothing.
      const cityAsState = city.length > 2 ? normalizeUsStateCode(city) : "";
      if (cityAsState && (!region || region === cityAsState)) {
        region = cityAsState;
        city = "";
      }
      const addressAsState = address.length > 2 ? normalizeUsStateCode(address) : "";
      if (!city && !region && addressAsState) region = addressAsState;
      state.address = address || [city, region].filter(Boolean).join(", ") || zip;
      state.city =
        city || (!region && address && !/^\d{5}$/.test(address) ? address : "");
      state.state = region;
      state.zip = zip;
      state.detectAttempted = true;
    },
    clearLocation(state) {
      state.address = "";
      state.zip = "";
      state.city = "";
      state.state = "";
      state.country = "";
      state.latitude = null;
      state.longitude = null;
      state.detectError = null;
      // User cleared the search — do not auto-detect again; show unfiltered results.
      state.detectAttempted = true;
      state.detecting = false;
      state.routePinned = false;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(detectCurrentLocation.pending, (state) => {
        state.detecting = true;
        state.detectError = null;
      })
      .addCase(detectCurrentLocation.fulfilled, (state, action) => {
        state.detecting = false;
        state.detectAttempted = true;
        // A landing page set its City + State while the lookup ran: keep the page's place.
        if (state.routePinned) return;
        state.address = action.payload.address;
        state.zip = action.payload.zip;
        state.city = action.payload.city;
        state.state = action.payload.state;
        state.country = action.payload.country;
        state.latitude = action.payload.latitude;
        state.longitude = action.payload.longitude;
        state.detectError = null;
      })
      .addCase(detectCurrentLocation.rejected, (state, action) => {
        state.detecting = false;
        state.detectAttempted = true;
        state.detectError = action.payload ?? "Could not get your current location.";
      });
  },
});

export const {
  setLocation,
  setLocationFromPlace,
  setLocationAddress,
  hydrateLocationIfEmpty,
  setRouteLocation,
  clearLocation,
} = locationSlice.actions;

export default locationSlice.reducer;
