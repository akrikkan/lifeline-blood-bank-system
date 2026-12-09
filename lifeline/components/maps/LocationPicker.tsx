"use client";
/**
 * components/maps/LocationPicker.tsx
 *
 * Admin-facing interactive location picker (Leaflet + Nominatim).
 *
 * ROOT CAUSE (see analysis below for full detail):
 *   The previous implementation tried to detect "modal visible" using
 *   requestAnimationFrame -> microtask -> setTimeout(10ms) -> setTimeout(100ms).
 *   If the modal mounts the component while still display:none / 0x0
 *   (very common with portal-based modals that mount children before the
 *   open transition), `mapContainerRef.current.clientWidth/clientHeight`
 *   is 0 at ALL of those checkpoints. `initMap()` either never runs, or
 *   runs against a 0x0 container, so `L.map()` creates a map with no
 *   visible size and no tiles are requested.
 *
 *   Worse: every "fallback" path (`fallbackTimerRef`, `ultimateFallbackRef`)
 *   was gated on `mapRef.current` being truthy. If init never ran,
 *   `mapRef.current` stayed null forever, so `mapReady` never flipped to
 *   true and `mapError` was never set -> infinite spinner with NO console
 *   error, exactly as reported.
 *
 * FIX STRATEGY:
 *   1. Use a ResizeObserver on the container. Initialize Leaflet only once
 *      the container reports non-zero width AND height. This correctly
 *      waits for the modal's open animation/transition to complete,
 *      regardless of how long it takes.
 *   2. Add a hard timeout (8s) independent of `mapRef.current` that sets
 *      a visible `mapError` if the container NEVER becomes visible/sized.
 *      This guarantees the spinner always resolves to either a map or an
 *      error message.
 *   3. Call `invalidateSize()` after init AND again via the ResizeObserver
 *      whenever the container size changes post-init (covers modal resize
 *      / animation finishing after map creation).
 *   4. Guard against React Strict Mode double-mount: `mountedRef` is reset
 *      to true at the top of the effect (not just on declaration), and
 *      `mapRef.current` truthiness prevents a second `L.map()` call on the
 *      same container.
 *   5. Verbose, labeled console logging at every step: mount/unmount,
 *      container dimensions, map creation success/failure, tile
 *      load/error events.
 *   6. Tile load/error now update visible state (not just console.warn),
 *      so CORS/network tile failures are surfaced to the user.
 */

import React, {
  useEffect,
  useRef,
  useState,
  useCallback,
} from "react";
import { MapPin, LocateFixed, X, Loader2, AlertTriangle } from "lucide-react";

import GeoSearchBar from "@/components/maps/GeoSearchBar";
import {
  COLOMBO_CENTER,
  TILE_LAYERS,
  DEFAULT_TILE,
  nominatimReverse,
  debounce,
} from "@/lib/leaflet";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface LatLng {
  lat: number;
  lng: number;
}

export interface LocationPickerProps {
  value: LatLng | null;
  onChange: (pos: LatLng, address?: string) => void;
  placeholder?: string;
  className?: string;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const REVERSE_GEOCODE_DEBOUNCE_MS = 600;

/** If the container never reports a non-zero size within this window,
 *  give up and show an error instead of spinning forever. */
const CONTAINER_VISIBLE_TIMEOUT_MS = 8000;

/** If tiles haven't fired a single load/error event within this window
 *  after the map is created, warn (but don't block — some tile servers
 *  are just slow). */
const TILE_LOAD_WARNING_MS = 6000;

// ─── Component ────────────────────────────────────────────────────────────────

function LocationPickerInner({
  value,
  onChange,
  placeholder = "Search or click on map to set location...",
  className = "",
}: LocationPickerProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const markerRef = useRef<import("leaflet").Marker | null>(null);
  const mountedRef = useRef(true);
  const abortRef = useRef<AbortController | null>(null);
  const resizeObserverRef = useRef<ResizeObserver | null>(null);
  const initStartedRef = useRef(false);
  const visibilityTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tileWarningTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tileEventReceivedRef = useRef(false);

  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);
  const [tileWarning, setTileWarning] = useState<string | null>(null);
  const [address, setAddress] = useState("");
  const [locating, setLocating] = useState(false);

  // ── Debounced reverse geocoder ──────────────────────────────────────────
  const doReverseGeocode = useCallback(async (lat: number, lng: number) => {
    abortRef.current?.abort();
    abortRef.current = new AbortController();
    try {
      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("Reverse geocoding timeout")), 10_000)
      );
      const addr = await Promise.race([
        nominatimReverse(lat, lng, abortRef.current.signal),
        timeoutPromise,
      ]);
      if (mountedRef.current) setAddress(addr);
      return addr;
    } catch (err) {
      if (mountedRef.current) {
        console.warn(
          "[LocationPicker] Reverse geocoding failed:",
          err instanceof Error ? err.message : "Unknown error"
        );
      }
      return "";
    }
  }, []);

  // Stable debounced wrapper — created once via useRef so the debounce
  // timer survives re-renders correctly.
  const debouncedReverseGeocodeRef = useRef(
    debounce(
      (lat: unknown, lng: unknown) =>
        doReverseGeocode(lat as number, lng as number),
      REVERSE_GEOCODE_DEBOUNCE_MS
    )
  );
  const debouncedReverseGeocode = debouncedReverseGeocodeRef.current.debounced;

  // ── Map initialisation ──────────────────────────────────────────────────
  useEffect(() => {
    // CHANGE: Reset mountedRef to true at the start of every effect run.
    // In React Strict Mode, the effect runs: mount -> cleanup -> mount
    // again synchronously. The cleanup from the FIRST mount sets
    // mountedRef.current = false. Without this reset, the SECOND mount
    // would immediately think the component is "unmounted" and bail out
    // of initMap before it ever runs.
    mountedRef.current = true;
    initStartedRef.current = false;

    console.debug("[LocationPicker] Effect run: mount");

    const container = mapContainerRef.current;
    if (!container) {
      // This should not normally happen since the ref is attached in the
      // same render, but guard anyway and surface it loudly.
      console.error(
        "[LocationPicker] mapContainerRef.current is null on mount — " +
          "the <div ref={mapContainerRef}> did not render."
      );
      setMapError("Map container failed to render.");
      return;
    }

    if (mapRef.current) {
      console.warn("[LocationPicker] Map instance already exists — skipping re-init");
      return;
    }

    // CHANGE: log initial dimensions immediately on mount, before any
    // observer fires. This tells us straight away whether the container
    // is 0x0 because the modal is hidden.
    const rect0 = container.getBoundingClientRect();
    console.debug(
      `[LocationPicker] Initial container size: ${rect0.width}px x ${rect0.height}px ` +
        `(clientWidth=${container.clientWidth}, clientHeight=${container.clientHeight})`
    );

    const tryInit = (source: string) => {
      if (initStartedRef.current) return;
      if (!mountedRef.current) {
        console.warn(`[LocationPicker] tryInit(${source}): component unmounted, aborting`);
        return;
      }
      if (mapRef.current) {
        console.warn(`[LocationPicker] tryInit(${source}): map already exists, aborting`);
        return;
      }
      const w = container.clientWidth;
      const h = container.clientHeight;
      console.debug(
        `[LocationPicker] tryInit(${source}): container size = ${w}px x ${h}px`
      );
      if (w === 0 || h === 0) {
        console.debug(
          `[LocationPicker] tryInit(${source}): container has zero size — waiting for ResizeObserver`
        );
        return;
      }

      initStartedRef.current = true;
      if (visibilityTimeoutRef.current !== null) {
        clearTimeout(visibilityTimeoutRef.current);
        visibilityTimeoutRef.current = null;
      }
      console.debug(`[LocationPicker] tryInit(${source}): container is visible, calling initMap()`);
      void initMap(container, w, h);
    };

    // CHANGE (core fix): ResizeObserver fires whenever the container's
    // size changes — including the moment a modal's open animation
    // finishes and the container transitions from 0x0 (or display:none,
    // which ResizeObserver also reports as a 0x0 entry) to its real size.
    // This is the correct, deterministic replacement for the old
    // RAF/microtask/setTimeout guessing chain.
    if (typeof ResizeObserver !== "undefined") {
      resizeObserverRef.current = new ResizeObserver((entries) => {
        for (const entry of entries) {
          const { width, height } = entry.contentRect;
          console.debug(
            `[LocationPicker] ResizeObserver: container resized to ${width}px x ${height}px`
          );
          if (width > 0 && height > 0) {
            tryInit("ResizeObserver");
          }
          // CHANGE: also keep Leaflet in sync if the container resizes
          // again AFTER the map already exists (e.g. modal animation
          // settles after initial paint, or window resize).
          if (mapRef.current && mountedRef.current) {
            mapRef.current.invalidateSize({ animate: false });
            console.debug("[LocationPicker] ResizeObserver: invalidateSize() called post-init");
          }
        }
      });
      resizeObserverRef.current.observe(container);
    } else {
      console.warn("[LocationPicker] ResizeObserver unsupported — falling back to immediate init attempt");
    }

    // Try immediately too, in case the container already has a real size
    // (e.g. the modal was already open / not animated).
    tryInit("immediate");

    // CHANGE: hard ceiling — if the container NEVER reports a non-zero
    // size (e.g. modal stuck closed, CSS bug, parent has display:none
    // permanently), stop waiting and show a real error instead of an
    // infinite spinner.
    visibilityTimeoutRef.current = setTimeout(() => {
      if (!mountedRef.current) return;
      if (initStartedRef.current) return; // already initialized, nothing to do
      const w = container.clientWidth;
      const h = container.clientHeight;
      console.error(
        `[LocationPicker] Container never became visible after ${CONTAINER_VISIBLE_TIMEOUT_MS}ms ` +
          `(final size ${w}px x ${h}px) — giving up`
      );
      setMapError(
        "Map could not load: the map container has zero size. " +
          "Check that the modal is not using display:none or 0 height for this element."
      );
    }, CONTAINER_VISIBLE_TIMEOUT_MS);

    async function initMap(el: HTMLDivElement, w: number, h: number) {
      try {
        console.debug("[LocationPicker] initMap: importing leaflet…");
        const L = await import("leaflet");
        console.debug("[LocationPicker] initMap: leaflet imported OK");

        // Guard: component may have unmounted during the async import.
        if (!mountedRef.current) {
          console.warn("[LocationPicker] initMap: component unmounted during import, aborting");
          return;
        }
        if (mapRef.current) {
          console.warn("[LocationPicker] initMap: map already created elsewhere, aborting");
          return;
        }

        // Re-check size right before creating the map — it could have
        // changed during the async import.
        const w2 = el.clientWidth;
        const h2 = el.clientHeight;
        console.debug(
          `[LocationPicker] initMap: container size right before L.map() = ${w2}px x ${h2}px ` +
            `(was ${w}px x ${h}px when scheduled)`
        );
        if (w2 === 0 || h2 === 0) {
          console.warn(
            "[LocationPicker] initMap: container became 0-size again before init — " +
              "re-arming ResizeObserver path"
          );
          initStartedRef.current = false;
          return;
        }

        // Fix default icon path issue with webpack/Next.js.
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        delete (L.Icon.Default.prototype as any)._getIconUrl;
        L.Icon.Default.mergeOptions({
          iconRetinaUrl: "/leaflet/marker-icon-2x.png",
          iconUrl: "/leaflet/marker-icon.png",
          shadowUrl: "/leaflet/marker-shadow.png",
        });

        const center = value ?? COLOMBO_CENTER;
        console.debug(
          `[LocationPicker] initMap: creating L.map() centered at [${center.lat}, ${center.lng}]`
        );

        let map: import("leaflet").Map;
        try {
          map = L.map(el, {
            center: [center.lat, center.lng],
            zoom: 13,
            zoomControl: false,
            attributionControl: true,
            dragging: true,
            touchZoom: true,
            scrollWheelZoom: true,
          });
        } catch (mapCreateErr) {
          // CHANGE: L.map() throws synchronously if `el` already has a
          // Leaflet instance attached (e.g. duplicate init). Surface this
          // clearly instead of letting it bubble as an unhandled error.
          console.error("[LocationPicker] initMap: L.map() threw:", mapCreateErr);
          throw mapCreateErr;
        }

        console.debug("[LocationPicker] initMap: L.map() created successfully");
        L.control.zoom({ position: "topright" }).addTo(map);

        // ── Tile layer with load/error handling ──
        const cfg = TILE_LAYERS[DEFAULT_TILE];
        const tileLayer = L.tileLayer(cfg.url, {
          attribution: cfg.attribution,
          maxZoom: cfg.maxZoom,
          detectRetina: true,
        } as import("leaflet").TileLayerOptions);

        tileLayer.on("loading", () => {
          console.debug("[LocationPicker] tileLayer: loading tiles…");
        });

        tileLayer.on("load", () => {
          tileEventReceivedRef.current = true;
          if (tileWarningTimerRef.current !== null) {
            clearTimeout(tileWarningTimerRef.current);
            tileWarningTimerRef.current = null;
          }
          if (mountedRef.current) setTileWarning(null);
          console.debug("[LocationPicker] tileLayer: all visible tiles loaded successfully");
        });

        tileLayer.on("tileerror", (err) => {
          tileEventReceivedRef.current = true;
          console.error(
            "[LocationPicker] tileLayer: tile failed to load (CORS/network/rate-limit?)",
            err
          );
          if (mountedRef.current) {
            setTileWarning(
              "Some map tiles failed to load. This is usually a network, CORS, or " +
                "Content-Security-Policy issue (check connect-src/img-src for the tile host)."
            );
          }
        });

        tileLayer.addTo(map);

        // CHANGE: if neither "load" nor "tileerror" fires within
        // TILE_LOAD_WARNING_MS, the map itself is working (it rendered),
        // but tiles are silently stuck — warn without blocking the UI.
        tileWarningTimerRef.current = setTimeout(() => {
          if (!mountedRef.current) return;
          if (!tileEventReceivedRef.current) {
            console.warn(
              `[LocationPicker] No tile load/error event after ${TILE_LOAD_WARNING_MS}ms — ` +
                "tiles may be stuck (check network tab for the tile request status)"
            );
            setTileWarning(
              "Map tiles are taking unusually long to load. Check your network connection."
            );
          }
        }, TILE_LOAD_WARNING_MS);

        // ── Custom draggable marker ──
        const pickerIcon = L.divIcon({
          className: "leaflet-div-icon",
          html: `
            <div class="location-picker-marker">
              <div class="location-picker-marker__dot"></div>
              <div class="location-picker-marker__ring"></div>
            </div>`,
          iconSize: [40, 50],
          iconAnchor: [20, 50],
          popupAnchor: [0, -52],
        });

        const marker = L.marker(
          value ? [value.lat, value.lng] : [center.lat, center.lng],
          {
            icon: pickerIcon,
            draggable: true,
            title: "Drag to adjust location",
            opacity: value ? 1 : 0,
          }
        ).addTo(map);

        // Click map → place/move marker
        map.on("click", (e: import("leaflet").LeafletMouseEvent) => {
          const latlng = e.latlng;
          const pos = { lat: latlng.lat, lng: latlng.lng };
          marker.setLatLng(latlng);
          marker.setOpacity(1);
          onChange(pos);
          debouncedReverseGeocode(pos.lat, pos.lng);
        });

        // Drag end → update + reverse geocode
        marker.on("dragend", () => {
          const pos = marker.getLatLng();
          const latlng = { lat: pos.lat, lng: pos.lng };
          onChange(latlng);
          debouncedReverseGeocode(latlng.lat, latlng.lng);
        });

        // Live coordinate update while dragging
        marker.on("drag", () => {
          const pos = marker.getLatLng();
          onChange({ lat: pos.lat, lng: pos.lng });
        });

        // ── Store refs ──
        mapRef.current = map;
        markerRef.current = marker;

        if (mountedRef.current) {
          setMapReady(true);
          // CHANGE: invalidateSize on the next animation frame so Leaflet
          // recalculates internal pixel origin/size after React's paint.
          requestAnimationFrame(() => {
            if (mapRef.current && mountedRef.current) {
              mapRef.current.invalidateSize({ animate: false });
              const size = mapRef.current.getSize();
              console.debug(
                `[LocationPicker] initMap: invalidateSize() done — map size now ${size.x}px x ${size.y}px`
              );
            }
          });
          console.debug("[LocationPicker] initMap: SUCCESS — map initialized and ready");
        }
      } catch (err) {
        console.error("[LocationPicker] initMap: FAILED —", err);
        initStartedRef.current = false;
        if (mountedRef.current) {
          const errorMsg =
            err instanceof Error ? err.message : "Map failed to initialize";
          setMapError(errorMsg);
          // Ensure spinner is hidden even on failure.
          setMapReady(true);
        }
      }
    }

    // ── Cleanup on unmount ──
    return () => {
      console.debug("[LocationPicker] Effect cleanup: unmounting");
      mountedRef.current = false;

      if (visibilityTimeoutRef.current !== null) {
        clearTimeout(visibilityTimeoutRef.current);
        visibilityTimeoutRef.current = null;
      }
      if (tileWarningTimerRef.current !== null) {
        clearTimeout(tileWarningTimerRef.current);
        tileWarningTimerRef.current = null;
      }
      if (resizeObserverRef.current) {
        resizeObserverRef.current.disconnect();
        resizeObserverRef.current = null;
      }
      abortRef.current?.abort();

      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        console.debug("[LocationPicker] Effect cleanup: Leaflet map instance removed");
      }
      initStartedRef.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Sync external value prop ─────────────────────────────────────────────
  useEffect(() => {
    if (!mapRef.current || !markerRef.current) return;
    if (value) {
      mapRef.current.setView([value.lat, value.lng], mapRef.current.getZoom());
      markerRef.current.setLatLng([value.lat, value.lng]);
      markerRef.current.setOpacity(1);
    } else {
      markerRef.current.setOpacity(0);
    }
  }, [value]);

  // ── Search result handler ────────────────────────────────────────────────
  const handleSearchPlace = useCallback(
    (pos: { lat: number; lng: number }, addr: string) => {
      if (!mapRef.current || !markerRef.current) return;
      mapRef.current.flyTo([pos.lat, pos.lng], 16, {
        duration: 0.8,
        easeLinearity: 0.3,
      });
      markerRef.current.setLatLng([pos.lat, pos.lng]);
      markerRef.current.setOpacity(1);
      setAddress(addr);
      onChange(pos, addr);
    },
    [onChange]
  );

  // ── GPS "Use My Location" ────────────────────────────────────────────────
  const locateMe = useCallback(() => {
    if (!navigator.geolocation) {
      setMapError("Geolocation is not supported by your browser");
      return;
    }
    setLocating(true);
    setMapError(null);

    const geolocationTimeout = setTimeout(() => {
      if (mountedRef.current) {
        setLocating(false);
        setMapError("Location request timed out. Please try again.");
        console.warn("[LocationPicker] Geolocation timeout");
      }
    }, 15_000);

    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        clearTimeout(geolocationTimeout);
        if (!mountedRef.current) return;

        const pos = { lat: coords.latitude, lng: coords.longitude };

        mapRef.current?.flyTo([pos.lat, pos.lng], 16, {
          duration: 0.9,
          easeLinearity: 0.3,
        });
        markerRef.current?.setLatLng([pos.lat, pos.lng]);
        markerRef.current?.setOpacity(1);

        const addr = await doReverseGeocode(pos.lat, pos.lng);
        if (mountedRef.current) {
          onChange(pos, addr);
          setLocating(false);
        }
      },
      (error) => {
        clearTimeout(geolocationTimeout);
        if (!mountedRef.current) return;
        setLocating(false);
        const errorMsg =
          error.code === error.PERMISSION_DENIED
            ? "Location permission denied"
            : error.code === error.POSITION_UNAVAILABLE
            ? "Position unavailable"
            : error.code === error.TIMEOUT
            ? "Geolocation timed out"
            : "Geolocation failed";
        setMapError(errorMsg);
        console.warn("[LocationPicker] Geolocation error:", errorMsg);
      },
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 0 }
    );
  }, [doReverseGeocode, onChange]);

  // ── Clear selected location ──────────────────────────────────────────────
  const clearLocation = useCallback(() => {
    markerRef.current?.setOpacity(0);
    setAddress("");
    onChange({ lat: 0, lng: 0 } as unknown as LatLng);
  }, [onChange]);

  // ── Render ───────────────────────────────────────────────────────────────
  return (
    <div className={`flex flex-col gap-2 ${className}`}>

      {/* Search bar + GPS button */}
      <div className="flex items-stretch gap-2">
        <GeoSearchBar
          onPlace={handleSearchPlace}
          placeholder={placeholder}
          className="flex-1"
        />
        <button
          type="button"
          onClick={locateMe}
          disabled={locating}
          title="Use my location"
          aria-label="Use my current location"
          className="shrink-0 p-2.5 rounded-xl border border-obsidian-200 dark:border-obsidian-700
                     bg-white dark:bg-obsidian-900 hover:bg-crimson-50 dark:hover:bg-crimson-950
                     transition-colors disabled:opacity-60 disabled:cursor-wait"
        >
          {locating ? (
            <Loader2 size={16} className="text-crimson-500 animate-spin" />
          ) : (
            <LocateFixed size={16} className="text-crimson-500" />
          )}
        </button>
      </div>

      {/* Map wrapper — explicit pixel dimensions on both wrapper and canvas */}
      <div
        className="relative rounded-xl overflow-hidden border border-obsidian-200 dark:border-obsidian-700"
        style={{ height: 320, minHeight: 320, width: "100%", minWidth: "100%" }}
      >

        {/* Error overlay — shown if init permanently failed */}
        {mapError && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2
                          bg-obsidian-100 dark:bg-obsidian-900 text-center px-6 z-20">
            <MapPin size={32} className="text-crimson-500" />
            <p className="text-sm font-medium text-obsidian-700 dark:text-obsidian-300">
              Maps unavailable
            </p>
            <p className="text-xs text-obsidian-500">{mapError}</p>
            <button
              type="button"
              onClick={() => setMapError(null)}
              className="mt-1 text-xs text-crimson-500 underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Loading spinner — hidden once mapReady OR mapError */}
        {!mapReady && !mapError && (
          <div className="absolute inset-0 flex items-center justify-center
                          bg-obsidian-100 dark:bg-obsidian-900 z-10">
            <div className="w-8 h-8 border-2 border-crimson-500 border-t-transparent
                            rounded-full animate-spin" />
          </div>
        )}

        {/* Leaflet canvas — explicit pixel height, never 0 */}
        <div
          ref={mapContainerRef}
          style={{ height: 320, minHeight: 320, width: "100%" }}
          aria-label="Location picker map — click to place marker"
          role="application"
        />

        {/* Tile warning banner — non-blocking, map still usable */}
        {tileWarning && mapReady && !mapError && (
          <div
            className="absolute top-2 left-2 right-2 z-10 flex items-start gap-2
                        bg-amber-950/90 border border-amber-700 text-amber-200
                        text-xs rounded-lg px-3 py-2"
          >
            <AlertTriangle size={14} className="shrink-0 mt-0.5" />
            <span>{tileWarning}</span>
            <button
              type="button"
              onClick={() => setTileWarning(null)}
              className="ml-auto shrink-0 text-amber-300 hover:text-amber-100"
              aria-label="Dismiss tile warning"
            >
              <X size={12} />
            </button>
          </div>
        )}

        {/* "Click to place" hint */}
        {mapReady && !value && !mapError && (
          <div
            className="absolute bottom-2 left-1/2 -translate-x-1/2
                        bg-obsidian-950/80 backdrop-blur-sm text-obsidian-300 text-xs
                        px-3 py-1.5 rounded-full pointer-events-none select-none
                        border border-obsidian-700 z-10"
          >
            Click map to place marker
          </div>
        )}
      </div>

      {/* Coordinate + address display */}
      {value && (
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            {address && (
              <p className="text-xs text-obsidian-500 dark:text-obsidian-400 truncate mb-0.5">
                {address}
              </p>
            )}
            <p className="text-xs text-obsidian-500 dark:text-obsidian-400 font-mono">
              📍 {value.lat.toFixed(6)}, {value.lng.toFixed(6)}
            </p>
          </div>
          <button
            type="button"
            onClick={clearLocation}
            className="shrink-0 p-1.5 rounded-lg text-obsidian-500 hover:text-obsidian-300
                       hover:bg-obsidian-800 transition-colors"
            aria-label="Clear selected location"
          >
            <X size={13} />
          </button>
        </div>
      )}
    </div>
  );
}

// ─── SSR-safe export ──────────────────────────────────────────────────────────
// Import in parent with:
//   const LocationPicker = dynamic(() => import("@/components/maps/LocationPicker"), { ssr: false });

export default LocationPickerInner;