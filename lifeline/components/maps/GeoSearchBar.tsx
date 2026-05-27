"use client";
import React, { useEffect, useRef, useState } from "react";
import { loadGoogleMaps } from "@/lib/googleMaps";
import { Search, X } from "lucide-react";

interface GeoSearchBarProps {
  onPlace: (pos: { lat: number; lng: number }, address: string) => void;
  placeholder?: string;
  className?: string;
}

export default function GeoSearchBar({
  onPlace,
  placeholder = "Search city or blood bank…",
  className = "",
}: GeoSearchBarProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const acRef    = useRef<google.maps.places.Autocomplete | null>(null);
  const [value, setValue] = useState("");

  useEffect(() => {
    if (!inputRef.current) return;

    loadGoogleMaps().then(() => {
      if (!inputRef.current) return;

      acRef.current = new google.maps.places.Autocomplete(inputRef.current, {
        types:  ["geocode", "establishment"],
        componentRestrictions: { country: "lk" },
        fields: ["geometry", "formatted_address", "name"],
      });

      acRef.current.addListener("place_changed", () => {
        const place = acRef.current!.getPlace();
        const loc   = place.geometry?.location;
        if (!loc) return;
        const pos     = { lat: loc.lat(), lng: loc.lng() };
        const address = place.formatted_address ?? place.name ?? "";
        setValue(address);
        onPlace(pos, address);
      });
    });
  }, [onPlace]);

  return (
    <div className={`relative flex items-center ${className}`}>
      <Search
        size={16}
        className="absolute left-3.5 text-obsidian-400 pointer-events-none z-10"
      />
      <input
        ref={inputRef}
        type="text"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={placeholder}
        className="input-base pl-10 pr-9 text-sm"
        autoComplete="off"
      />
      {value && (
        <button
          type="button"
          onClick={() => { setValue(""); if (inputRef.current) inputRef.current.value = ""; }}
          className="absolute right-3 text-obsidian-400 hover:text-obsidian-700 z-10"
        >
          <X size={14} />
        </button>
      )}
    </div>
  );
}
