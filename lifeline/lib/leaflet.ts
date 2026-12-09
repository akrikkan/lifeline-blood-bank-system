/**
 * lib/leaflet.ts
 *
 * Shared Leaflet utilities for the Blood Bank Finder.
 * All Google Maps dependencies removed — fully open-source stack.
 *
 * Exports:
 *  - Tile layer configurations
 *  - Marker icon factories (blood bank, user location)
 *  - directionsUrl() — OpenStreetMap directions
 *  - Nominatim search/reverse-geocode helpers
 *  - Shared TypeScript types
 */

// ─── Types ────────────────────────────────────────────────────────────────────

export interface LatLng {
  lat: number;
  lng: number;
}

export interface TileLayerConfig {
  id: string;
  label: string;
  url: string;
  attribution: string;
  maxZoom: number;
  /** Extra options forwarded to Leaflet TileLayer */
  options?: Record<string, unknown>;
}

export interface NominatimResult {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
  type: string;
  importance: number;
  address?: {
    city?: string;
    town?: string;
    village?: string;
    county?: string;
    state?: string;
    country?: string;
  };
}

// ─── Tile layer catalogue ─────────────────────────────────────────────────────

export const TILE_LAYERS: Record<string, TileLayerConfig> = {
  /** Standard OpenStreetMap tiles; no provider API key is required. */
  osm: {
    id: "osm",
    label: "OpenStreetMap",
    url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    maxZoom: 19,
  },
} as const;

export type TileLayerId = keyof typeof TILE_LAYERS;
export const DEFAULT_TILE: TileLayerId = "osm";

// ─── Map defaults ─────────────────────────────────────────────────────────────

/** Geographical centre of Sri Lanka */
export const SRI_LANKA_CENTER: LatLng = { lat: 7.8731, lng: 80.7718 };
export const SRI_LANKA_DEFAULT_ZOOM = 8;

/** Colombo, used for admin LocationPicker default */
export const COLOMBO_CENTER: LatLng = { lat: 6.9271, lng: 79.8612 };

// ─── Directions ───────────────────────────────────────────────────────────────

/**
 * Returns an OSM directions URL (no API key required).
 * Opens the OSM routing engine with the destination pre-filled.
 */
export function directionsUrl(destLat: number, destLng: number): string {
  return `https://www.openstreetmap.org/directions?engine=graphhopper_car&route=;;${destLat},${destLng}`;
}

// ─── Marker icon helpers ──────────────────────────────────────────────────────

/**
 * Capacity colour mapping.
 * Matches existing BloodBankMap business logic exactly.
 */
export const CAPACITY_COLORS: Record<string, string> = {
  High:   "#22c55e", // emerald-500
  Medium: "#f59e0b", // amber-500
  Low:    "#ef4444", // red-500
};

function getCapacityColor(capacity: string): string {
  return CAPACITY_COLORS[capacity] ?? CAPACITY_COLORS.Low;
}

/**
 * Builds a CSS-based blood-bank teardrop pin as a Leaflet divIcon HTML string.
 * Uses CSS custom properties so it survives SSR / hydration safely.
 *
 * Characteristics:
 *  - Teardrop shape via clip-path
 *  - White circular inset with medical cross
 *  - Drop shadow
 *  - Retina-safe (SVG-free, pure CSS)
 */
export function buildBloodBankIconHTML(capacity: string): string {
  const color = getCapacityColor(capacity);
  return `
    <div class="bb-marker" style="--marker-color:${color};">
      <div class="bb-marker__pin">
        <div class="bb-marker__inner">
          <svg viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg"
               width="14" height="14" aria-hidden="true">
            <path d="M10 2v16M2 10h16" stroke="#fff" stroke-width="2.8"
                  stroke-linecap="round"/>
          </svg>
        </div>
      </div>
      <div class="bb-marker__tail"></div>
    </div>`;
}

/**
 * HTML for the animated pulsing user-location marker.
 */
export const USER_LOCATION_ICON_HTML = `
  <div class="user-location-marker" aria-label="Your location">
    <div class="user-location-marker__pulse"></div>
    <div class="user-location-marker__dot"></div>
  </div>`;

// ─── Nominatim helpers ────────────────────────────────────────────────────────
//
// Requests are now routed through the Next.js App Router proxy at
//   /api/geocode          (forward search)
//   /api/geocode/reverse  (reverse geocode)
//
// This avoids browser-side CORS issues and satisfies Nominatim's
// requirement for a proper User-Agent header (set server-side in the
// route handlers).

/**
 * Proxy response shape for forward geocode.
 * Matches NominatimResult but may also carry an `error` key on failure.
 */
interface GeocodeProxyResponse {
  error?: string;
}

/**
 * Proxy response shape for reverse geocode.
 */
interface ReverseGeocodeProxyResponse {
  display_name?: string;
  error?: string;
}

/**
 * Forward geocode search restricted to Sri Lanka.
 * Routes through /api/geocode so the server sets the correct User-Agent.
 *
 * @param query   - Free-text location query (min 2 chars)
 * @param signal  - Optional AbortSignal for cancellation
 * @returns       Array of Nominatim results (empty array = no matches)
 * @throws        Error on network failure or non-OK proxy response
 */
export async function nominatimSearch(
  query: string,
  signal?: AbortSignal
): Promise<NominatimResult[]> {
  const params = new URLSearchParams({
    q: query,
    limit: "5",
    countrycodes: "lk",
    addressdetails: "1",
  });

  const res = await fetch(`/api/geocode?${params.toString()}`, { signal });

  if (!res.ok) {
    let detail = "";
    try {
      const body = (await res.json()) as GeocodeProxyResponse;
      detail = body.error ? ` — ${body.error}` : "";
    } catch {
      // ignore parse error
    }
    throw new Error(`Geocode search failed: ${res.status}${detail}`);
  }

  const data = await res.json();

  // Guard: proxy always returns an array, but be defensive
  if (!Array.isArray(data)) {
    throw new Error("Unexpected geocode response shape");
  }

  return data as NominatimResult[];
}

/**
 * Reverse geocode a coordinate pair via the server-side proxy.
 * Returns a human-readable address string, or an empty string when no
 * place is found at the given coordinates.
 *
 * @param lat    - Decimal latitude
 * @param lng    - Decimal longitude
 * @param signal - Optional AbortSignal for cancellation
 * @returns      Human-readable address, or "" if none found
 * @throws       Error on network failure or non-OK proxy response
 */
export async function nominatimReverse(
  lat: number,
  lng: number,
  signal?: AbortSignal
): Promise<string> {
  const params = new URLSearchParams({
    lat: lat.toString(),
    lng: lng.toString(),
  });

  const res = await fetch(`/api/geocode/reverse?${params.toString()}`, {
    signal,
  });

  if (!res.ok) {
    let detail = "";
    try {
      const body = (await res.json()) as ReverseGeocodeProxyResponse;
      detail = body.error ? ` — ${body.error}` : "";
    } catch {
      // ignore parse error
    }
    throw new Error(`Reverse geocode failed: ${res.status}${detail}`);
  }

  const data = (await res.json()) as ReverseGeocodeProxyResponse;
  return data.display_name ?? "";
}

// ─── Debounce utility ─────────────────────────────────────────────────────────

/**
 * Lightweight debounce that returns a cancel function.
 * Used in GeoSearchBar and LocationPicker to respect Nominatim rate limits.
 */
export function debounce<T extends (...args: unknown[]) => void>(
  fn: T,
  ms: number
): { debounced: T; cancel: () => void } {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const debounced = ((...args: unknown[]) => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  }) as T;
  const cancel = () => { if (timer) clearTimeout(timer); };
  return { debounced, cancel };
}

// ─── Leaflet dynamic import helper ───────────────────────────────────────────

/**
 * Dynamically imports Leaflet only on the client.
 * Caches the module reference to avoid repeated dynamic imports.
 * Safe to call multiple times; resolves immediately after first load.
 */
let _leafletModule: typeof import("leaflet") | null = null;

export async function getLeaflet(): Promise<typeof import("leaflet")> {
  if (_leafletModule) return _leafletModule;
  _leafletModule = await import("leaflet");
  return _leafletModule;
}