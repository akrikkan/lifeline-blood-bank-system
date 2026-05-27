"use client";
import React, { useEffect, useRef, useState, useCallback } from "react";
import { loadGoogleMaps, createAutocomplete } from "@/lib/googleMaps";
import { MapPin, Search, LocateFixed, X } from "lucide-react";

export interface LatLng { lat: number; lng: number }

interface LocationPickerProps {
  value: LatLng | null;
  onChange: (pos: LatLng, address?: string) => void;
  placeholder?: string;
  className?: string;
}

// Default center: Colombo, Sri Lanka
const DEFAULT_CENTER = { lat: 6.9271, lng: 79.8612 };

export default function LocationPicker({
  value,
  onChange,
  placeholder = "Search for a location…",
  className = "",
}: LocationPickerProps) {
  const mapRef     = useRef<HTMLDivElement>(null);
  const inputRef   = useRef<HTMLInputElement>(null);
  const gmapRef    = useRef<google.maps.Map | null>(null);
  const markerRef  = useRef<google.maps.Marker | null>(null);
  const acRef      = useRef<google.maps.places.Autocomplete | null>(null);

  const [mapsReady, setMapsReady] = useState(false);
  const [mapError,  setMapError]  = useState<string | null>(null);
  const [address,   setAddress]   = useState("");

  // ── Init map once Google Maps is loaded ──────────────────────────────────
  useEffect(() => {
    loadGoogleMaps()
      .then(() => setMapsReady(true))
      .catch((e) => setMapError(e.message));
  }, []);

  useEffect(() => {
    if (!mapsReady || !mapRef.current) return;

    const center = value ?? DEFAULT_CENTER;

    const map = new google.maps.Map(mapRef.current, {
      center,
      zoom:             13,
      disableDefaultUI: true,
      zoomControl:      true,
      mapTypeControl:   false,
      fullscreenControl: false,
      styles: darkMapStyles,
    });

    const marker = new google.maps.Marker({
      position:  value ?? undefined,
      map,
      draggable: true,
      visible:   !!value,
      icon: {
        path:        google.maps.SymbolPath.CIRCLE,
        fillColor:   "#e51d2a",
        fillOpacity: 1,
        strokeColor: "#ffffff",
        strokeWeight: 2,
        scale:       10,
      },
    });

    // Click on map → move marker
    map.addListener("click", (e: google.maps.MapMouseEvent) => {
      if (!e.latLng) return;
      const pos = { lat: e.latLng.lat(), lng: e.latLng.lng() };
      marker.setPosition(e.latLng);
      marker.setVisible(true);
      reverseGeocode(pos.lat, pos.lng, (addr) => {
        setAddress(addr);
        if (inputRef.current) inputRef.current.value = addr;
      });
      onChange(pos, addr => addr);
    });

    // Drag marker
    marker.addListener("dragend", () => {
      const pos = marker.getPosition();
      if (!pos) return;
      const latlng = { lat: pos.lat(), lng: pos.lng() };
      reverseGeocode(latlng.lat, latlng.lng, (addr) => {
        setAddress(addr);
        if (inputRef.current) inputRef.current.value = addr;
        onChange(latlng, addr);
      });
    });

    gmapRef.current  = map;
    markerRef.current = marker;

    // Autocomplete
    if (inputRef.current) {
      acRef.current = createAutocomplete(inputRef.current, (place) => {
        const loc = place.geometry?.location;
        if (!loc) return;
        const pos = { lat: loc.lat(), lng: loc.lng() };
        map.setCenter(pos);
        map.setZoom(16);
        marker.setPosition(pos);
        marker.setVisible(true);
        const addr = place.formatted_address ?? place.name ?? "";
        setAddress(addr);
        onChange(pos, addr);
      });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapsReady]);

  // ── Sync external value changes ──────────────────────────────────────────
  useEffect(() => {
    if (!gmapRef.current || !markerRef.current) return;
    if (value) {
      gmapRef.current.setCenter(value);
      markerRef.current.setPosition(value);
      markerRef.current.setVisible(true);
    }
  }, [value]);

  // ── Use device location ──────────────────────────────────────────────────
  const locateMe = useCallback(() => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      const pos = { lat: coords.latitude, lng: coords.longitude };
      gmapRef.current?.setCenter(pos);
      gmapRef.current?.setZoom(16);
      markerRef.current?.setPosition(pos);
      markerRef.current?.setVisible(true);
      reverseGeocode(pos.lat, pos.lng, (addr) => {
        setAddress(addr);
        if (inputRef.current) inputRef.current.value = addr;
        onChange(pos, addr);
      });
    });
  }, [onChange]);

  const clearLocation = () => {
    markerRef.current?.setVisible(false);
    setAddress("");
    if (inputRef.current) inputRef.current.value = "";
  };

  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      {/* Search bar */}
      <div className="relative flex items-center gap-2">
        <div className="relative flex-1">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-obsidian-400 pointer-events-none" />
          <input
            ref={inputRef}
            type="text"
            placeholder={placeholder}
            defaultValue={address}
            className="input-base pl-9 pr-8 text-sm"
          />
          {address && (
            <button
              type="button"
              onClick={clearLocation}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-obsidian-400 hover:text-obsidian-700"
            >
              <X size={14} />
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={locateMe}
          title="Use my location"
          className="shrink-0 p-2.5 rounded-xl border border-obsidian-200 dark:border-obsidian-700 bg-white dark:bg-obsidian-900 hover:bg-crimson-50 dark:hover:bg-crimson-950 transition-colors"
        >
          <LocateFixed size={16} className="text-crimson-500" />
        </button>
      </div>

      {/* Map container */}
      <div className="relative rounded-xl overflow-hidden border border-obsidian-200 dark:border-obsidian-700" style={{ height: 320 }}>
        {mapError ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-obsidian-100 dark:bg-obsidian-900 text-center px-6">
            <MapPin size={32} className="text-crimson-500" />
            <p className="text-sm font-medium text-obsidian-700 dark:text-obsidian-300">Maps unavailable</p>
            <p className="text-xs text-obsidian-500">{mapError}</p>
          </div>
        ) : !mapsReady ? (
          <div className="absolute inset-0 flex items-center justify-center bg-obsidian-100 dark:bg-obsidian-900">
            <div className="w-8 h-8 border-2 border-crimson-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : null}
        <div ref={mapRef} className="w-full h-full" />
      </div>

      {/* Coordinate display */}
      {value && (
        <p className="text-xs text-obsidian-500 dark:text-obsidian-400 font-mono">
          📍 {value.lat.toFixed(6)}, {value.lng.toFixed(6)}
        </p>
      )}
    </div>
  );
}

// ── Reverse geocode helper ────────────────────────────────────────────────────
function reverseGeocode(lat: number, lng: number, cb: (addr: string) => void) {
  const geocoder = new google.maps.Geocoder();
  geocoder.geocode({ location: { lat, lng } }, (results, status) => {
    if (status === "OK" && results?.[0]) {
      cb(results[0].formatted_address);
    }
  });
}

// ── Dark map style ────────────────────────────────────────────────────────────
const darkMapStyles: google.maps.MapTypeStyle[] = [
  { elementType: "geometry",        stylers: [{ color: "#1a1a2e" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#242f3e" }] },
  { elementType: "labels.text.fill",   stylers: [{ color: "#746855" }] },
  { featureType: "road",            elementType: "geometry",   stylers: [{ color: "#2c2c44" }] },
  { featureType: "road",            elementType: "geometry.stroke", stylers: [{ color: "#212a37" }] },
  { featureType: "road",            elementType: "labels.text.fill", stylers: [{ color: "#9ca5b3" }] },
  { featureType: "water",           elementType: "geometry",   stylers: [{ color: "#0d1b2a" }] },
  { featureType: "water",           elementType: "labels.text.fill", stylers: [{ color: "#515c6d" }] },
  { featureType: "poi",             stylers: [{ visibility: "off" }] },
  { featureType: "transit",         stylers: [{ visibility: "off" }] },
  { featureType: "administrative.locality", elementType: "labels.text.fill", stylers: [{ color: "#d59563" }] },
];
