/**
 * lib/googleMaps.ts
 *
 * Loads the Google Maps JavaScript API once, returns a promise that resolves
 * when the global `google` object is ready.  Safe to call multiple times.
 */

declare global {
  interface Window {
    __gm_cb?: () => void;
    google?: typeof google;
  }
}

let _promise: Promise<void> | null = null;

export function loadGoogleMaps(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();

  // Already loaded
  if (window.google?.maps) return Promise.resolve();

  // In-flight load
  if (_promise) return _promise;

  _promise = new Promise((resolve, reject) => {
    const key = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
    if (!key) {
      reject(new Error("NEXT_PUBLIC_GOOGLE_MAPS_API_KEY is not set."));
      return;
    }

    // Callback name the API will call once loaded
    window.__gm_cb = resolve;

    const script   = document.createElement("script");
    script.async   = true;
    script.defer   = true;
    script.src     = `https://maps.googleapis.com/maps/api/js?key=${key}&libraries=places,geometry&callback=__gm_cb`;
    script.onerror = () => reject(new Error("Failed to load Google Maps script."));
    document.head.appendChild(script);
  });

  return _promise;
}

/** Convenience: create a Places Autocomplete bound to an <input> element. */
export function createAutocomplete(
  input: HTMLInputElement,
  onPlace: (place: google.maps.places.PlaceResult) => void,
  options?: google.maps.places.AutocompleteOptions
): google.maps.places.Autocomplete {
  const ac = new google.maps.places.Autocomplete(input, {
    types: ["geocode"],
    componentRestrictions: { country: "lk" },   // Sri Lanka — adjust as needed
    fields: ["geometry", "formatted_address", "name"],
    ...options,
  });

  ac.addListener("place_changed", () => {
    const place = ac.getPlace();
    if (place.geometry?.location) onPlace(place);
  });

  return ac;
}

/** Build a Google Maps Directions URL. */
export function directionsUrl(destLat: number, destLng: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${destLat},${destLng}&travelmode=driving`;
}
