"use client";
import { useState, useEffect, useCallback } from "react";
import { GeoPosition, distanceKm } from "./useGeolocation";
import type { BloodBank } from "@/components/useDB";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000/api";

export interface NearbyBank extends BloodBank {
  distanceKm: number;
  location?: {
    type: "Point";
    coordinates: [number, number]; // [lng, lat]
  };
}

interface UseNearbyBanksOptions {
  position: GeoPosition | null;
  radius: number;       // km
  bloodGroup?: string;
  enabled?: boolean;
}

export function useNearbyBanks({
  position,
  radius,
  bloodGroup,
  enabled = true,
}: UseNearbyBanksOptions) {
  const [banks,   setBanks]   = useState<NearbyBank[]>([]);
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState<string | null>(null);

  const fetch_ = useCallback(async () => {
    if (!position || !enabled) return;

    setLoading(true);
    setError(null);

    try {
      const token = localStorage.getItem("ll_token") ?? "";
      const params = new URLSearchParams({
        lat:    position.lat.toString(),
        lng:    position.lng.toString(),
        radius: radius.toString(),
        limit:  "50",
      });
      if (bloodGroup) params.set("bloodGroup", bloodGroup);

      const res = await fetch(`${API}/blood-banks/nearby?${params}`, {
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });

      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const data: NearbyBank[] = await res.json();

      // Enrich with client-side Haversine distance as fallback / validation
      const enriched = data.map((b) => {
        if (b.distanceKm != null) return { ...b, id: b.id ?? (b as any)._id };

        const coords = b.location?.coordinates;
        if (!coords) return { ...b, distanceKm: Infinity, id: b.id ?? (b as any)._id };

        const [lng, lat] = coords;
        return {
          ...b,
          id:         b.id ?? (b as any)._id,
          distanceKm: parseFloat(distanceKm(position.lat, position.lng, lat, lng).toFixed(2)),
        };
      });

      setBanks(enriched.sort((a, b) => a.distanceKm - b.distanceKm));
    } catch (err: any) {
      setError(err.message ?? "Failed to load nearby blood banks");
    } finally {
      setLoading(false);
    }
  }, [position, radius, bloodGroup, enabled]);

  useEffect(() => { fetch_(); }, [fetch_]);

  return { banks, loading, error, refetch: fetch_ };
}
