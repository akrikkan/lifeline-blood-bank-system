"use client";
/**
 * components/maps/BloodBankMap.tsx
 *
 * Production-grade interactive blood bank map built on Leaflet + React-Leaflet.
 * Replaces the previous Google Maps implementation with zero prop API changes.
 *
 * Features:
 *  - SSR-safe (next/dynamic ssr:false wrapper exported separately)
 *  - OpenStreetMap tile layer with layer switcher
 *  - Marker clustering via leaflet.markercluster (lazy, only when count > 10)
 *  - Animated user-location pulse marker
 *  - fitBounds on initial marker load
 *  - flyTo on bank selection
 *  - Side panel (desktop) / bottom-sheet (mobile) for selected bank info
 *  - Glassmorphism UI, fully accessible keyboard nav
 *  - Proper memory cleanup on unmount
 */

import React, {
  useEffect,
  useRef,
  useState,
  useCallback,
  useMemo,
} from "react";
import dynamic from "next/dynamic";
import {
  MapPin,
  Phone,
  Clock,
  Navigation,
  X,
  Droplets,
  Loader2,
  Layers,
  ChevronDown,
} from "lucide-react";

// Import Leaflet at module level for better stability
let L: typeof import("leaflet") | null = null;
const initLeaflet = async () => {
  if (!L) {
    L = await import("leaflet");
    // Fix default icon path issue with webpack/next.js
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    delete (L.Icon.Default.prototype as any)._getIconUrl;
    L.Icon.Default.mergeOptions({
      iconRetinaUrl: "/leaflet/marker-icon-2x.png",
      iconUrl: "/leaflet/marker-icon.png",
      shadowUrl: "/leaflet/marker-shadow.png",
    });
  }
  return L;
};

import type { NearbyBank } from "@/hooks/useNearbyBanks";
import type { BloodStock } from "@/components/useDB";
import { formatDistance } from "@/hooks/useGeolocation";

import {
  TILE_LAYERS,
  TileLayerId,
  DEFAULT_TILE,
  SRI_LANKA_CENTER,
  directionsUrl,
  buildBloodBankIconHTML,
  USER_LOCATION_ICON_HTML,
} from "@/lib/leaflet";

// ─── Props (unchanged from Google Maps version) ───────────────────────────────

interface BloodBankMapProps {
  banks: NearbyBank[];
  userPosition: { lat: number; lng: number } | null;
  stock: BloodStock[];
  onSelectBank?: (bank: NearbyBank) => void;
  className?: string;
}

// ─── Constants ───────────────────────────────────────────────────────────────

const CLUSTER_THRESHOLD = 10;
const SRI_LANKA_DEFAULT_ZOOM = 8;

// ─── Inner map component (client only) ───────────────────────────────────────

function BloodBankMapInner({
  banks,
  userPosition,
  stock,
  onSelectBank,
  className = "",
}: BloodBankMapProps) {
  // DOM ref for the map container
  const mapContainerRef = useRef<HTMLDivElement>(null);

  // Leaflet instance refs (never stored in React state to avoid re-renders)
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const tileLayerRef = useRef<import("leaflet").TileLayer | null>(null);
  const markerGroupRef = useRef<import("leaflet").FeatureGroup | null>(null);
  const clusterGroupRef = useRef<import("leaflet").MarkerClusterGroup | null>(null);
  const userMarkerRef = useRef<import("leaflet").Marker | null>(null);
  const markersRef = useRef<Map<string, import("leaflet").Marker>>(new Map());
  const boundsSetRef = useRef(false);

  // UI state
  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);
  const [selected, setSelected] = useState<NearbyBank | null>(null);
  const [activeTile, setActiveTile] = useState<TileLayerId>(DEFAULT_TILE);
  const [layerOpen, setLayerOpen] = useState(false);

  // ── Map initialisation ──────────────────────────────────────────────────
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) {
      console.log("[BloodBankMap] Early return - container:", !!mapContainerRef.current, "mapRef:", !!mapRef.current);
      return;
    }

    const abortController = new AbortController();
    let timeoutId: NodeJS.Timeout;

    async function initMap() {
      try {
        console.log("[BloodBankMap] Starting map initialization...");

        // Set a timeout to detect hanging initialization (30 seconds)
        timeoutId = setTimeout(() => {
          if (!mapRef.current && !abortController.signal.aborted) {
            console.warn("[BloodBankMap] Initialization timeout after 30s");
            setMapError("Map initialization timed out");
          }
        }, 30000);

        if (!mapContainerRef.current) {
          console.error("[BloodBankMap] Map container not found!");
          setMapError("Map container not found");
          return;
        }

        // Ensure container has visible dimensions
        const container = mapContainerRef.current;
        const rect = container.getBoundingClientRect();
        console.log("[BloodBankMap] Container dimensions:", { width: rect.width, height: rect.height, x: rect.x, y: rect.y });

        if (rect.width === 0 || rect.height === 0) {
          console.warn("[BloodBankMap] Container has zero dimensions - might still render");
        }

        console.log("[BloodBankMap] Initializing Leaflet...");
        const leaflet = await initLeaflet();
        console.log("[BloodBankMap] Leaflet initialized successfully");

        // Check if abort was requested while awaiting
        if (abortController.signal.aborted) {
          console.log("[BloodBankMap] Initialization aborted during leaflet init");
          return;
        }

        if (!mapContainerRef.current) {
          console.warn("[BloodBankMap] Container reference lost after leaflet init");
          return;
        }

        const center = userPosition ?? SRI_LANKA_CENTER;
        const zoom = userPosition ? 12 : SRI_LANKA_DEFAULT_ZOOM;

        console.log("[BloodBankMap] Creating Leaflet map with center:", center, "zoom:", zoom);
        const map = leaflet.map(mapContainerRef.current, {
          center: [center.lat, center.lng],
          zoom,
          zoomControl: false,
          attributionControl: true,
        });
        console.log("[BloodBankMap] Leaflet map created successfully");

        // Zoom control — top-right to keep left side clean
        leaflet.control.zoom({ position: "topright" }).addTo(map);
        console.log("[BloodBankMap] Zoom control added");

        // Tile layer
        const cfg = TILE_LAYERS[DEFAULT_TILE];
        console.log("[BloodBankMap] Loading tile layer:", cfg.id);
        tileLayerRef.current = leaflet.tileLayer(cfg.url, {
          attribution: cfg.attribution,
          maxZoom: cfg.maxZoom,
          // Retina tiles
          detectRetina: true,
        } as import("leaflet").TileLayerOptions).addTo(map);
        console.log("[BloodBankMap] Tile layer added");

        mapRef.current = map;

        if (!abortController.signal.aborted) {
          console.log("[BloodBankMap] Map ready - setting mapReady to true");
          setMapReady(true);
          clearTimeout(timeoutId);
        }
      } catch (err) {
        clearTimeout(timeoutId);
        if (abortController.signal.aborted) {
          console.log("[BloodBankMap] Initialization aborted with error:", err);
          return;
        }
        const errorMsg = err instanceof Error ? err.message : "Map failed to load";
        console.error("[BloodBankMap] Init error:", errorMsg, err);
        setMapError(errorMsg);
      }
    }

    initMap();

    return () => {
      clearTimeout(timeoutId);
      abortController.abort();
      if (mapRef.current) {
        console.log("[BloodBankMap] Cleaning up map on unmount");
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Tile layer switch ───────────────────────────────────────────────────
  useEffect(() => {
    if (!mapRef.current || !tileLayerRef.current) return;

    async function switchTile() {
      const L = await import("leaflet");
      if (!mapRef.current) return;
      if (tileLayerRef.current) {
        mapRef.current.removeLayer(tileLayerRef.current);
      }
      const cfg = TILE_LAYERS[activeTile];
      tileLayerRef.current = L.tileLayer(cfg.url, {
        attribution: cfg.attribution,
        maxZoom: cfg.maxZoom,
        detectRetina: true,
      } as import("leaflet").TileLayerOptions).addTo(mapRef.current);
    }

    switchTile();
  }, [activeTile]);

  // ── User location marker ────────────────────────────────────────────────
  useEffect(() => {
    if (!mapReady || !mapRef.current || !userPosition) return;

    async function updateUserMarker() {
      const L = await import("leaflet");
      if (!mapRef.current) return;

      const latlng: [number, number] = [userPosition!.lat, userPosition!.lng];

      if (userMarkerRef.current) {
        userMarkerRef.current.setLatLng(latlng);
      } else {
        const icon = L.divIcon({
          className: "",
          html: USER_LOCATION_ICON_HTML,
          iconSize: [40, 40],
          iconAnchor: [20, 20],
        });

        userMarkerRef.current = L.marker(latlng, {
          icon,
          zIndexOffset: 1000,
          title: "Your location",
          alt: "Your current location",
          keyboard: true,
        }).addTo(mapRef.current);
      }

      // Pan to user on first fix
      if (!boundsSetRef.current) {
        mapRef.current.flyTo(latlng, 12, { duration: 1.4, easeLinearity: 0.3 });
      }
    }

    updateUserMarker();
  }, [mapReady, userPosition]);

  // ── Blood bank markers ──────────────────────────────────────────────────
  useEffect(() => {
    if (!mapReady || !mapRef.current) {
      console.log("[BloodBankMap] syncMarkers skipped - mapReady:", mapReady, "mapRef:", !!mapRef.current);
      return;
    }

    async function syncMarkers() {
      const L = await import("leaflet");
      if (!mapRef.current) return;

      const map = mapRef.current;
      const useCluster = banks.length > CLUSTER_THRESHOLD;

      console.log("[BloodBankMap] syncMarkers - banks count:", banks.length, "useCluster:", useCluster);
      console.log("[BloodBankMap] First bank:", banks[0] ? { name: banks[0].name, coords: banks[0].location?.coordinates } : "none");

      // ── First render: set up layer group or cluster group ──
      if (!markerGroupRef.current && !clusterGroupRef.current) {
        if (useCluster) {
          try {
            await import("leaflet.markercluster");
            console.log("[BloodBankMap] Cluster group loaded");

            const clusterGroup = L.markerClusterGroup({
              chunkedLoading: true,
              maxClusterRadius: 60,
              spiderfyOnMaxZoom: true,
              showCoverageOnHover: false,
              zoomToBoundsOnClick: true,
              iconCreateFunction: (cluster: { getChildCount: () => number }) => {
                const count = cluster.getChildCount();
                const size = count < 10 ? "sm" : count < 50 ? "md" : "lg";
                return L.divIcon({
                  className: "",
                  html: `<div class="bb-cluster bb-cluster--${size}">${count}</div>`,
                  iconSize: [40, 40],
                  iconAnchor: [20, 20],
                });
              },
            });
            clusterGroup.addTo(map);
            clusterGroupRef.current = clusterGroup;
            console.log("[BloodBankMap] Cluster group added to map");
          } catch (err) {
            console.error("[BloodBankMap] Cluster failed, falling back:", err);
            // Cluster failed, fall back to feature group
            markerGroupRef.current = L.featureGroup().addTo(map);
          }
        } else {
          markerGroupRef.current = L.featureGroup().addTo(map);
          console.log("[BloodBankMap] Feature group added to map");
        }
      }

      // The container we add markers to
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const container: any = clusterGroupRef.current ?? markerGroupRef.current;
      if (!container) {
        console.warn("[BloodBankMap] No container available for markers");
        return;
      }

      // ── Remove stale markers ──
      const incomingIds = new Set(banks.map((b) => b.id));
      markersRef.current.forEach((marker, id) => {
        if (!incomingIds.has(id)) {
          container.removeLayer(marker);
          markersRef.current.delete(id);
        }
      });

      // ── Add / update markers ──
      const newMarkers: import("leaflet").Marker[] = [];
      let addedCount = 0;

      banks.forEach((bank) => {
        const coords = bank.location?.coordinates;
        if (!coords) {
          console.warn("[BloodBankMap] Bank has no coordinates:", bank.name);
          return;
        }
        const [lng, lat] = coords;
        const latlng: [number, number] = [lat, lng];

        if (markersRef.current.has(bank.id)) {
          markersRef.current.get(bank.id)!.setLatLng(latlng);
          return;
        }

        const icon = L.divIcon({
          className: "",
          html: buildBloodBankIconHTML(bank.capacity),
          iconSize: [36, 46],
          iconAnchor: [18, 46],
          popupAnchor: [0, -48],
        });

        const marker = L.marker(latlng, {
          icon,
          title: bank.name,
          alt: `${bank.name} blood bank`,
          keyboard: true,
          riseOnHover: true,
        });

        marker.on("click", () => {
          setSelected(bank);
          onSelectBank?.(bank);
          map.flyTo(latlng, Math.max(map.getZoom(), 14), {
            duration: 0.9,
            easeLinearity: 0.3,
          });
        });

        // Keyboard activation
        marker.on("keypress", (e: import("leaflet").LeafletKeyboardEvent) => {
          if (e.originalEvent.key === "Enter" || e.originalEvent.key === " ") {
            setSelected(bank);
            onSelectBank?.(bank);
          }
        });

        container.addLayer(marker);
        markersRef.current.set(bank.id, marker);
        newMarkers.push(marker);
        addedCount++;
      });

      console.log("[BloodBankMap] Added", addedCount, 'markers, total now:', markersRef.current.size);

      // ── fitBounds on initial load ──
      if (!boundsSetRef.current && banks.length > 0) {
        boundsSetRef.current = true;
        try {
          const group =
            markerGroupRef.current ??
            clusterGroupRef.current;

          if (group) {
            const bounds = group.getBounds();
            if (bounds.isValid()) {
              console.log("[BloodBankMap] Fitting bounds to markers");
              map.fitBounds(bounds, { padding: [40, 40], maxZoom: 13 });
            }
          }
        } catch (err) {
          console.warn("[BloodBankMap] fitBounds error:", err);
        }
      }
    }

    syncMarkers();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapReady, banks]);

  // ── Bank stock lookup ───────────────────────────────────────────────────
  const bankStock = useMemo(() => {
    if (!selected) return [];
    return stock.filter((s) => s.bankId === selected.id && s.units > 0);
  }, [selected, stock]);

  // Close panel on Escape
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelected(null);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  // ── Capacity badge helper ───────────────────────────────────────────────
  const capacityClass =
    selected?.capacity === "High"
      ? "badge-high"
      : selected?.capacity === "Medium"
      ? "badge-medium"
      : "badge-low";

  // ─── Render ──────────────────────────────────────────────────────────────
  return (
    <div className={`relative w-full ${className}`} style={{ minHeight: 480 }}>
      {/* Map canvas */}
      <div
        ref={mapContainerRef}
        className="w-full h-full rounded-2xl overflow-hidden border border-obsidian-200 dark:border-obsidian-700"
        style={{ minHeight: 480 }}
        aria-label="Blood bank map"
        role="region"
      />

      {/* Loading overlay */}
      {!mapReady && !mapError && (
        <div className="absolute inset-0 flex items-center justify-center rounded-2xl bg-obsidian-950/80 backdrop-blur pointer-events-none">
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="animate-spin text-crimson-500" size={32} />
            <p className="text-sm text-obsidian-300">Loading map…</p>
          </div>
        </div>
      )}

      {/* Error overlay */}
      {mapError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-2xl bg-obsidian-950/90">
          <MapPin className="text-crimson-500" size={40} />
          <p className="font-semibold text-obsidian-200">Map unavailable</p>
          <p className="text-xs text-obsidian-400 max-w-xs text-center">{mapError}</p>
        </div>
      )}

      {/* Layer switcher */}
      {mapReady && (
        <div className="absolute top-3 left-3 z-[400]">
          <div className="relative">
            <button
              onClick={() => setLayerOpen((v) => !v)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl
                         bg-obsidian-950/80 backdrop-blur-md border border-obsidian-700
                         text-obsidian-300 hover:text-obsidian-100 text-xs font-medium
                         transition-colors shadow-lg"
              aria-label="Switch map layer"
              aria-expanded={layerOpen}
            >
              <Layers size={13} />
              {TILE_LAYERS[activeTile].label}
              <ChevronDown
                size={12}
                className={`transition-transform duration-200 ${layerOpen ? "rotate-180" : ""}`}
              />
            </button>

            {layerOpen && (
              <div
                className="absolute top-full mt-1.5 left-0 min-w-[160px] rounded-xl
                            bg-obsidian-950/95 backdrop-blur-md border border-obsidian-700
                            shadow-2xl overflow-hidden"
                role="listbox"
                aria-label="Map layers"
              >
                {Object.values(TILE_LAYERS).map((layer) => (
                  <button
                    key={layer.id}
                    onClick={() => {
                      setActiveTile(layer.id as TileLayerId);
                      setLayerOpen(false);
                    }}
                    role="option"
                    aria-selected={activeTile === layer.id}
                    className={`w-full px-3 py-2 text-left text-xs transition-colors
                      ${
                        activeTile === layer.id
                          ? "bg-crimson-900/40 text-crimson-400 font-medium"
                          : "text-obsidian-300 hover:bg-obsidian-800/60 hover:text-obsidian-100"
                      }`}
                  >
                    {layer.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Info panel – selected bank ── */}
      {selected && (
        <div
          className="
            absolute bottom-4 left-4 right-4
            md:top-3 md:right-3 md:bottom-auto md:left-auto md:w-80
            bg-obsidian-950/95 backdrop-blur-md rounded-2xl
            border border-obsidian-700 p-4 shadow-2xl z-[400]
            animate-in slide-in-from-bottom-2 duration-200
          "
          role="complementary"
          aria-label={`Details for ${selected.name}`}
        >
          {/* Header */}
          <div className="flex items-start justify-between gap-2 mb-3">
            <div className="flex-1 min-w-0">
              <span className={`${capacityClass} mb-1.5`}>
                {selected.capacity}
              </span>
              <h3 className="font-semibold text-obsidian-100 text-sm leading-snug truncate mt-1">
                {selected.name}
              </h3>
            </div>
            <button
              onClick={() => setSelected(null)}
              className="shrink-0 p-1 rounded-lg hover:bg-obsidian-800 text-obsidian-400
                         hover:text-obsidian-200 transition-colors"
              aria-label="Close details panel"
            >
              <X size={15} />
            </button>
          </div>

          {/* Details */}
          <div className="space-y-1.5 text-xs text-obsidian-400">
            {selected.address && (
              <div className="flex items-start gap-1.5">
                <MapPin size={12} className="mt-0.5 shrink-0 text-crimson-500" />
                <span className="leading-relaxed">{selected.address}</span>
              </div>
            )}
            {selected.phone && (
              <div className="flex items-center gap-1.5">
                <Phone size={12} className="shrink-0 text-crimson-500" />
                <span>{selected.phone}</span>
              </div>
            )}
            {selected.hours && (
              <div className="flex items-center gap-1.5">
                <Clock size={12} className="shrink-0 text-crimson-500" />
                <span>{selected.hours}</span>
              </div>
            )}
            {selected.distanceKm !== undefined && (
              <div className="flex items-center gap-1.5">
                <Navigation size={12} className="shrink-0 text-blue-400" />
                <span className="text-blue-300 font-medium">
                  {formatDistance(selected.distanceKm)} away
                </span>
              </div>
            )}
          </div>

          {/* Blood groups available */}
          {bankStock.length > 0 && (
            <div className="mt-3 pt-3 border-t border-obsidian-700">
              <div className="flex items-center gap-1.5 mb-2">
                <Droplets size={11} className="text-crimson-500" />
                <span className="text-xs font-medium text-obsidian-300">
                  Available Blood
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {bankStock.map((s) => (
                  <span
                    key={s.id}
                    className="px-2 py-0.5 rounded-full bg-crimson-950/60 text-crimson-400
                               border border-crimson-800 text-xs font-mono font-bold"
                  >
                    {s.type}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Directions */}
          {selected.location?.coordinates && (
            <a
              href={directionsUrl(
                selected.location.coordinates[1],
                selected.location.coordinates[0]
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 flex items-center justify-center gap-2 w-full py-2 rounded-xl
                         bg-crimson-600 hover:bg-crimson-500 text-white text-xs font-semibold
                         transition-colors focus:outline-none focus:ring-2 focus:ring-crimson-400"
              aria-label={`Get directions to ${selected.name}`}
            >
              <Navigation size={13} />
              Get Directions
            </a>
          )}
        </div>
      )}
    </div>
  );
}

// ─── SSR-safe export via next/dynamic ────────────────────────────────────────

/**
 * Default export is wrapped with next/dynamic + ssr:false.
 * This prevents Leaflet's DOM-dependent code from running on the server,
 * which would cause hydration mismatches.
 *
 * The component API is IDENTICAL to the Google Maps version — zero call-site
 * changes required.
 */
const BloodBankMap = dynamic(() => Promise.resolve(BloodBankMapInner), {
  ssr: false,
  loading: () => (
    <div
      className="relative w-full rounded-2xl overflow-hidden border border-obsidian-700
                 bg-obsidian-950/80 flex items-center justify-center"
      style={{ minHeight: 480 }}
    >
      <div className="flex flex-col items-center gap-3">
        <Loader2 className="animate-spin text-crimson-500" size={32} />
        <p className="text-sm text-obsidian-300">Loading map…</p>
      </div>
    </div>
  ),
});

export default BloodBankMap;

// ─── Named export ────────────────────────────────────────────────────────────
export type { BloodBankMapProps };
