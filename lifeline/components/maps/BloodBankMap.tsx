"use client";
import React, {
  useEffect, useRef, useState, useCallback, useMemo
} from "react";
import { loadGoogleMaps, directionsUrl } from "@/lib/googleMaps";
import { formatDistance } from "@/hooks/useGeolocation";
import {
  MapPin, Phone, Clock, Navigation, X, Droplets, Loader2
} from "lucide-react";
import type { NearbyBank } from "@/hooks/useNearbyBanks";
import type { BloodStock } from "@/components/useDB";

interface BloodBankMapProps {
  banks:       NearbyBank[];
  userPosition: { lat: number; lng: number } | null;
  stock:       BloodStock[];
  onSelectBank?: (bank: NearbyBank) => void;
  className?:  string;
}

// Marker cluster threshold
const CLUSTER_ZOOM = 11;

export default function BloodBankMap({
  banks, userPosition, stock, onSelectBank, className = ""
}: BloodBankMapProps) {
  const mapRef    = useRef<HTMLDivElement>(null);
  const gmapRef   = useRef<google.maps.Map | null>(null);
  const markerMap = useRef<Map<string, google.maps.Marker>>(new Map());
  const userMarkerRef = useRef<google.maps.Marker | null>(null);
  const infoWindowRef = useRef<google.maps.InfoWindow | null>(null);

  const [ready,  setReady]  = useState(false);
  const [error,  setError]  = useState<string | null>(null);
  const [selected, setSelected] = useState<NearbyBank | null>(null);

  // ── Load Google Maps ────────────────────────────────────────────────────
  useEffect(() => {
    loadGoogleMaps()
      .then(() => setReady(true))
      .catch((e) => setError(e.message));
  }, []);

  // ── Init map ────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!ready || !mapRef.current) return;

    const center = userPosition ?? { lat: 7.8731, lng: 80.7718 }; // Sri Lanka center

    const map = new google.maps.Map(mapRef.current, {
      center,
      zoom:               userPosition ? 12 : 8,
      disableDefaultUI:   true,
      zoomControl:        true,
      fullscreenControl:  false,
      mapTypeControl:     false,
      streetViewControl:  false,
      styles:             darkMapStyles,
    });

    infoWindowRef.current = new google.maps.InfoWindow();
    gmapRef.current       = map;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  // ── User location marker ────────────────────────────────────────────────
  useEffect(() => {
    if (!gmapRef.current || !userPosition) return;

    if (userMarkerRef.current) {
      userMarkerRef.current.setPosition(userPosition);
    } else {
      userMarkerRef.current = new google.maps.Marker({
        position:  userPosition,
        map:       gmapRef.current,
        title:     "Your location",
        zIndex:    999,
        icon: {
          path:        google.maps.SymbolPath.CIRCLE,
          fillColor:   "#3b82f6",
          fillOpacity: 1,
          strokeColor: "#ffffff",
          strokeWeight: 3,
          scale:       9,
        },
      });

      // Pulse ring
      new google.maps.Marker({
        position: userPosition,
        map: gmapRef.current,
        icon: {
          path:        google.maps.SymbolPath.CIRCLE,
          fillColor:   "#3b82f6",
          fillOpacity: 0.15,
          strokeColor: "#3b82f6",
          strokeWeight: 1,
          scale:       20,
        },
        zIndex: 998,
      });
    }
  }, [userPosition]);

  // ── Blood bank markers ──────────────────────────────────────────────────
  useEffect(() => {
    if (!gmapRef.current) return;

    const map = gmapRef.current;

    // Remove stale markers
    markerMap.current.forEach((m, id) => {
      if (!banks.find((b) => b.id === id)) {
        m.setMap(null);
        markerMap.current.delete(id);
      }
    });

    banks.forEach((bank) => {
      const coords = bank.location?.coordinates;
      if (!coords) return;
      const [lng, lat] = coords;
      const pos = { lat, lng };

      if (markerMap.current.has(bank.id)) {
        markerMap.current.get(bank.id)!.setPosition(pos);
        return;
      }

      const marker = new google.maps.Marker({
        position: pos,
        map,
        title:    bank.name,
        icon: {
          url: buildSVGMarker(bank.capacity),
          scaledSize: new google.maps.Size(36, 36),
          anchor:     new google.maps.Point(18, 36),
        },
      });

      marker.addListener("click", () => {
        setSelected(bank);
        onSelectBank?.(bank);
        map.panTo(pos);
        map.setZoom(Math.max(map.getZoom() ?? 12, 14));
      });

      markerMap.current.set(bank.id, marker);
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [banks, ready]);

  // ── Center on user when position becomes available ──────────────────────
  useEffect(() => {
    if (!gmapRef.current || !userPosition) return;
    gmapRef.current.panTo(userPosition);
    gmapRef.current.setZoom(12);
  }, [userPosition]);

  // ── Bank stock lookup ───────────────────────────────────────────────────
  const bankStock = useMemo(() => {
    if (!selected) return [];
    return stock.filter((s) => s.bankId === selected.id && s.units > 0);
  }, [selected, stock]);

  const focusBank = useCallback((bank: NearbyBank) => {
    if (!gmapRef.current) return;
    const coords = bank.location?.coordinates;
    if (!coords) return;
    const [lng, lat] = coords;
    gmapRef.current.panTo({ lat, lng });
    gmapRef.current.setZoom(16);
    setSelected(bank);
  }, []);

  return (
    <div className={`relative w-full ${className}`}>
      {/* Map canvas */}
      <div
        ref={mapRef}
        className="w-full rounded-2xl overflow-hidden border border-obsidian-200 dark:border-obsidian-700"
        style={{ height: "100%", minHeight: 480 }}
      />

      {/* Loading overlay */}
      {!ready && !error && (
        <div className="absolute inset-0 flex items-center justify-center rounded-2xl bg-obsidian-950/80 backdrop-blur">
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="animate-spin text-crimson-500" size={32} />
            <p className="text-sm text-obsidian-300">Loading map…</p>
          </div>
        </div>
      )}

      {/* Error overlay */}
      {error && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-2xl bg-obsidian-950/90">
          <MapPin className="text-crimson-500" size={40} />
          <p className="font-semibold text-obsidian-200">Map unavailable</p>
          <p className="text-xs text-obsidian-400 max-w-xs text-center">{error}</p>
        </div>
      )}

      {/* Info panel – selected bank */}
      {selected && (
        <div className="absolute bottom-4 left-4 right-4 md:left-auto md:right-4 md:w-80
                        bg-obsidian-950/95 backdrop-blur-md rounded-2xl border border-obsidian-700
                        p-4 shadow-2xl z-10 animate-in slide-in-from-bottom-2 duration-200">
          <div className="flex items-start justify-between gap-2 mb-3">
            <div className="flex-1 min-w-0">
              <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium mb-1.5
                ${selected.capacity === "High"   ? "bg-emerald-950/60 text-emerald-400 border border-emerald-800" :
                  selected.capacity === "Medium" ? "bg-amber-950/60  text-amber-400  border border-amber-800"  :
                                                   "bg-red-950/60    text-red-400    border border-red-800"}`}>
                {selected.capacity}
              </span>
              <h3 className="font-semibold text-obsidian-100 text-sm leading-snug truncate">
                {selected.name}
              </h3>
            </div>
            <button
              onClick={() => setSelected(null)}
              className="shrink-0 p-1 rounded-lg hover:bg-obsidian-800 text-obsidian-400 hover:text-obsidian-200 transition-colors"
            >
              <X size={15} />
            </button>
          </div>

          <div className="space-y-1.5 text-xs text-obsidian-400">
            <div className="flex items-start gap-1.5">
              <MapPin size={12} className="mt-0.5 shrink-0 text-crimson-500" />
              <span className="leading-relaxed">{selected.address}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Phone size={12} className="shrink-0 text-crimson-500" />
              <span>{selected.phone}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Clock size={12} className="shrink-0 text-crimson-500" />
              <span>{selected.hours}</span>
            </div>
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
                <span className="text-xs font-medium text-obsidian-300">Available Blood</span>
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

          {/* Directions button */}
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
                         transition-colors"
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

// ── SVG marker builder ────────────────────────────────────────────────────────
function buildSVGMarker(capacity: string): string {
  const fill =
    capacity === "High"   ? "#22c55e" :
    capacity === "Medium" ? "#f59e0b" :
                            "#ef4444";

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="36" height="44" viewBox="0 0 36 44">
      <filter id="shadow" x="-30%" y="-20%" width="160%" height="160%">
        <feDropShadow dx="0" dy="2" stdDeviation="2" flood-opacity="0.4"/>
      </filter>
      <g filter="url(#shadow)">
        <path d="M18 2C10.268 2 4 8.268 4 16c0 11 14 26 14 26S32 27 32 16C32 8.268 25.732 2 18 2z"
              fill="#1a0a0b" stroke="${fill}" stroke-width="1.5"/>
        <circle cx="18" cy="16" r="9" fill="${fill}" opacity="0.9"/>
        <path d="M18 11 L18 21 M13 16 L23 16" stroke="white" stroke-width="2.5"
              stroke-linecap="round"/>
      </g>
    </svg>`;

  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

// ── Dark map styles ───────────────────────────────────────────────────────────
const darkMapStyles: google.maps.MapTypeStyle[] = [
  { elementType: "geometry",            stylers: [{ color: "#1a1a2e" }] },
  { elementType: "labels.text.stroke",  stylers: [{ color: "#242f3e" }] },
  { elementType: "labels.text.fill",    stylers: [{ color: "#746855" }] },
  { featureType: "road",  elementType: "geometry",  stylers: [{ color: "#2c2c44" }] },
  { featureType: "road",  elementType: "geometry.stroke", stylers: [{ color: "#212a37" }] },
  { featureType: "road",  elementType: "labels.text.fill", stylers: [{ color: "#9ca5b3" }] },
  { featureType: "water", elementType: "geometry",  stylers: [{ color: "#0d1b2a" }] },
  { featureType: "poi",   stylers: [{ visibility: "off" }] },
  { featureType: "transit", stylers: [{ visibility: "off" }] },
  { featureType: "administrative.locality", elementType: "labels.text.fill", stylers: [{ color: "#d59563" }] },
];
