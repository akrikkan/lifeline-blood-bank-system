/**
 * app/api/geocode/route.ts
 *
 * Server-side proxy for Nominatim forward geocoding.
 * Forwards requests to https://nominatim.openstreetmap.org/search
 * with proper server-side headers to satisfy Nominatim's usage policy.
 *
 * Query params forwarded from the client:
 *   q            — free-text search string (required)
 *   limit        — max results (default: 5)
 *   countrycodes — comma-separated ISO codes (default: "lk")
 *   addressdetails — 0|1 (default: 1)
 */

import { NextRequest, NextResponse } from "next/server";

// ── Types ─────────────────────────────────────────────────────────────────────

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
    country_code?: string;
  };
}

// ── Constants ─────────────────────────────────────────────────────────────────

const NOMINATIM_SEARCH = "https://nominatim.openstreetmap.org/search";
const USER_AGENT = "LifeLine Blood Bank Locator/1.0";
const ACCEPT_LANGUAGE = "en";

// ── GET handler ───────────────────────────────────────────────────────────────

export async function GET(request: NextRequest): Promise<NextResponse> {
  const { searchParams } = request.nextUrl;

  // ── Validate required params ───────────────────────────────────────────
  const q = searchParams.get("q")?.trim();

  if (!q) {
    console.warn("[geocode] Request received with missing or empty 'q' param");
    return NextResponse.json(
      { error: "Missing required parameter: q" },
      { status: 400 }
    );
  }

  if (q.length < 2) {
    console.warn(`[geocode] Request received with too-short query: "${q}"`);
    return NextResponse.json(
      { error: "Query must be at least 2 characters" },
      { status: 400 }
    );
  }

  // ── Build upstream URL ─────────────────────────────────────────────────
  const upstreamParams = new URLSearchParams({
    q,
    format: "json",
    addressdetails: searchParams.get("addressdetails") ?? "1",
    limit: searchParams.get("limit") ?? "5",
    countrycodes: searchParams.get("countrycodes") ?? "lk",
  });

  const upstreamUrl = `${NOMINATIM_SEARCH}?${upstreamParams.toString()}`;

  console.log(`[geocode] Request received — q="${q}"`);

  // ── Fetch from Nominatim ───────────────────────────────────────────────
  let upstreamRes: Response;

  try {
    upstreamRes = await fetch(upstreamUrl, {
      headers: {
        "User-Agent": USER_AGENT,
        "Accept-Language": ACCEPT_LANGUAGE,
        Accept: "application/json",
      },
      // Next.js fetch cache: revalidate every 60 s so repeated identical
      // queries don't hammer Nominatim but stay reasonably fresh.
      next: { revalidate: 60 },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[geocode] Network error reaching Nominatim: ${message}`);
    return NextResponse.json(
      { error: "Upstream geocoding service unreachable", detail: message },
      { status: 502 }
    );
  }

  console.log(
    `[geocode] Upstream response status: ${upstreamRes.status} for q="${q}"`
  );

  // ── Handle non-OK upstream responses ──────────────────────────────────
  if (upstreamRes.status === 429) {
    console.warn("[geocode] Nominatim rate limit hit (429)");
    return NextResponse.json(
      { error: "Geocoding service rate limit exceeded. Please try again shortly." },
      {
        status: 429,
        headers: {
          "Retry-After": "2",
        },
      }
    );
  }

  if (!upstreamRes.ok) {
    const body = await upstreamRes.text().catch(() => "");
    console.error(
      `[geocode] Upstream error ${upstreamRes.status}: ${body.slice(0, 200)}`
    );
    return NextResponse.json(
      { error: `Upstream geocoding error: ${upstreamRes.status}` },
      { status: 502 }
    );
  }

  // ── Parse and return results ───────────────────────────────────────────
  let results: NominatimResult[];

  try {
    results = (await upstreamRes.json()) as NominatimResult[];
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[geocode] Failed to parse Nominatim JSON: ${message}`);
    return NextResponse.json(
      { error: "Invalid response from geocoding service" },
      { status: 502 }
    );
  }

  if (!Array.isArray(results)) {
    console.warn("[geocode] Unexpected Nominatim response shape (not an array)");
    return NextResponse.json(
      { error: "Unexpected response shape from geocoding service" },
      { status: 502 }
    );
  }

  if (results.length === 0) {
    console.log(`[geocode] No results found for q="${q}"`);
  } else {
    console.log(`[geocode] Returning ${results.length} result(s) for q="${q}"`);
  }

  // Always return an array (possibly empty) — never null
  return NextResponse.json(results, {
    status: 200,
    headers: {
      // Allow clients to cache successful results for a short time
      "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120",
    },
  });
}