/**
 * app/api/geocode/reverse/route.ts
 *
 * Server-side proxy for Nominatim reverse geocoding.
 * Forwards requests to https://nominatim.openstreetmap.org/reverse
 * with proper server-side headers to satisfy Nominatim's usage policy.
 *
 * Query params:
 *   lat  — decimal latitude  (required)
 *   lng  — decimal longitude (required)
 *   zoom — Nominatim detail level 0–18 (optional, default: 18 = building)
 */

import { NextRequest, NextResponse } from "next/server";

// ── Types ─────────────────────────────────────────────────────────────────────

export interface NominatimReverseResult {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
  address?: {
    road?: string;
    suburb?: string;
    city?: string;
    town?: string;
    village?: string;
    county?: string;
    state?: string;
    postcode?: string;
    country?: string;
    country_code?: string;
  };
  error?: string;
}

// ── Constants ─────────────────────────────────────────────────────────────────

const NOMINATIM_REVERSE = "https://nominatim.openstreetmap.org/reverse";
const USER_AGENT = "LifeLine Blood Bank Locator/1.0";
const ACCEPT_LANGUAGE = "en";

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Returns true if the string is a valid finite decimal number. */
function isValidCoord(value: string | null): value is string {
  if (!value) return false;
  const n = Number(value);
  return Number.isFinite(n);
}

// ── GET handler ───────────────────────────────────────────────────────────────

export async function GET(request: NextRequest): Promise<NextResponse> {
  const { searchParams } = request.nextUrl;

  const lat = searchParams.get("lat");
  const lng = searchParams.get("lng");

  // ── Validate coordinates ───────────────────────────────────────────────
  if (!isValidCoord(lat) || !isValidCoord(lng)) {
    console.warn(
      `[geocode/reverse] Request received with invalid params — lat="${lat}" lng="${lng}"`
    );
    return NextResponse.json(
      { error: "Missing or invalid parameters: lat and lng must be finite numbers" },
      { status: 400 }
    );
  }

  const latNum = Number(lat);
  const lngNum = Number(lng);

  if (latNum < -90 || latNum > 90) {
    return NextResponse.json(
      { error: "lat must be between -90 and 90" },
      { status: 400 }
    );
  }

  if (lngNum < -180 || lngNum > 180) {
    return NextResponse.json(
      { error: "lng must be between -180 and 180" },
      { status: 400 }
    );
  }

  // ── Build upstream URL ─────────────────────────────────────────────────
  // Nominatim expects "lon", not "lng"
  const upstreamParams = new URLSearchParams({
    lat,
    lon: lng,
    format: "json",
    addressdetails: "1",
    zoom: searchParams.get("zoom") ?? "18",
  });

  const upstreamUrl = `${NOMINATIM_REVERSE}?${upstreamParams.toString()}`;

  console.log(
    `[geocode/reverse] Request received — lat=${lat} lng=${lng}`
  );

  // ── Fetch from Nominatim ───────────────────────────────────────────────
  let upstreamRes: Response;

  try {
    upstreamRes = await fetch(upstreamUrl, {
      headers: {
        "User-Agent": USER_AGENT,
        "Accept-Language": ACCEPT_LANGUAGE,
        Accept: "application/json",
      },
      next: { revalidate: 300 }, // Reverse geocode results change rarely
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(
      `[geocode/reverse] Network error reaching Nominatim: ${message}`
    );
    return NextResponse.json(
      { error: "Upstream geocoding service unreachable", detail: message },
      { status: 502 }
    );
  }

  console.log(
    `[geocode/reverse] Upstream response status: ${upstreamRes.status} for lat=${lat} lng=${lng}`
  );

  // ── Handle non-OK upstream responses ──────────────────────────────────
  if (upstreamRes.status === 429) {
    console.warn("[geocode/reverse] Nominatim rate limit hit (429)");
    return NextResponse.json(
      { error: "Geocoding service rate limit exceeded. Please try again shortly." },
      {
        status: 429,
        headers: { "Retry-After": "2" },
      }
    );
  }

  if (!upstreamRes.ok) {
    const body = await upstreamRes.text().catch(() => "");
    console.error(
      `[geocode/reverse] Upstream error ${upstreamRes.status}: ${body.slice(0, 200)}`
    );
    return NextResponse.json(
      { error: `Upstream geocoding error: ${upstreamRes.status}` },
      { status: 502 }
    );
  }

  // ── Parse and return result ────────────────────────────────────────────
  let result: NominatimReverseResult;

  try {
    result = (await upstreamRes.json()) as NominatimReverseResult;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(
      `[geocode/reverse] Failed to parse Nominatim JSON: ${message}`
    );
    return NextResponse.json(
      { error: "Invalid response from geocoding service" },
      { status: 502 }
    );
  }

  // Nominatim returns a JSON object with an "error" key when coords are
  // valid numbers but don't resolve to any known place.
  if (result.error) {
    console.log(
      `[geocode/reverse] No place found at lat=${lat} lng=${lng}: ${result.error}`
    );
    return NextResponse.json(
      { display_name: "", error: result.error },
      { status: 200 } // Still 200 — "not found" is a valid response, not a server error
    );
  }

  if (!result.display_name) {
    console.log(
      `[geocode/reverse] Empty display_name for lat=${lat} lng=${lng}`
    );
    return NextResponse.json({ display_name: "" }, { status: 200 });
  }

  console.log(
    `[geocode/reverse] Resolved lat=${lat} lng=${lng} → "${result.display_name.slice(0, 80)}..."`
  );

  return NextResponse.json(result, {
    status: 200,
    headers: {
      "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
    },
  });
}