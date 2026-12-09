"use client";
/**
 * components/maps/GeoSearchBar.tsx
 *
 * Replaces Google Places Autocomplete with Nominatim forward geocoding.
 *
 * Features:
 *  - 300ms debounce, min 3 chars, max 5 results
 *  - Keyboard navigation (↑↓ Enter Escape)
 *  - ARIA combobox pattern (accessible dropdown)
 *  - Loading state spinner
 *  - Graceful empty state + network error messages
 *  - AbortController to cancel in-flight requests
 *  - Dark theme Tailwind styling, matches existing input-base class
 *  - Portal-based dropdown: renders in document.body so it is NEVER
 *    clipped by overflow:hidden/auto on any ancestor (modal, map wrapper, etc.)
 *
 * Props are IDENTICAL to the Google Maps version — zero call-site changes.
 */

import React, {
  useRef,
  useState,
  useCallback,
  useEffect,
  useId,
} from "react";
import { createPortal } from "react-dom";
import { Search, X, Loader2, MapPin, AlertCircle } from "lucide-react";
import { nominatimSearch, type NominatimResult } from "@/lib/leaflet";

// ─── Props (unchanged) ────────────────────────────────────────────────────────

interface GeoSearchBarProps {
  onPlace: (pos: { lat: number; lng: number }, address: string) => void;
  placeholder?: string;
  className?: string;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const DEBOUNCE_MS = 300;
const MIN_CHARS = 3;
const MAX_RESULTS = 5;

// ─── Dropdown position type ───────────────────────────────────────────────────

interface DropdownRect {
  top: number;
  left: number;
  width: number;
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function GeoSearchBar({
  onPlace,
  placeholder = "Search city or blood bank…",
  className = "",
}: GeoSearchBarProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<NominatimResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [selectedLabel, setSelectedLabel] = useState("");
  const [dropdownRect, setDropdownRect] = useState<DropdownRect | null>(null);
  const [mounted, setMounted] = useState(false);

  const listboxId = useId();
  const inputId = useId();

  // ── Track client mount for portal ───────────────────────────────────────
  useEffect(() => {
    setMounted(true);
  }, []);

  // ── Recalculate dropdown position whenever it opens or the input moves ──
  const updateDropdownPosition = useCallback(() => {
    if (!inputRef.current) return;
    const rect = inputRef.current.getBoundingClientRect();
    setDropdownRect({
      top: rect.bottom + window.scrollY,
      left: rect.left + window.scrollX,
      width: rect.width,
    });
  }, []);

  useEffect(() => {
    if (!open) return;
    updateDropdownPosition();

    // Keep position in sync while user scrolls / resizes inside the modal
    window.addEventListener("scroll", updateDropdownPosition, true);
    window.addEventListener("resize", updateDropdownPosition);
    return () => {
      window.removeEventListener("scroll", updateDropdownPosition, true);
      window.removeEventListener("resize", updateDropdownPosition);
    };
  }, [open, updateDropdownPosition]);

  // ── Search ──────────────────────────────────────────────────────────────
  const runSearch = useCallback(async (q: string) => {
    abortRef.current?.abort();
    abortRef.current = new AbortController();

    setLoading(true);
    setError(null);

    try {
      const data = await nominatimSearch(q, abortRef.current.signal);
      setResults(data.slice(0, MAX_RESULTS));
      setOpen(true);
      setActiveIndex(-1);
    } catch (err) {
      if ((err as Error).name === "AbortError") return;
      setError("Search unavailable. Please try again.");
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, []);

  // ── Input change handler with debounce ──────────────────────────────────
  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const val = e.target.value;
      setQuery(val);
      setSelectedLabel("");

      if (debounceTimer.current) clearTimeout(debounceTimer.current);

      if (val.length < MIN_CHARS) {
        setResults([]);
        setOpen(false);
        setError(null);
        return;
      }

      debounceTimer.current = setTimeout(() => runSearch(val), DEBOUNCE_MS);
    },
    [runSearch]
  );

  // ── Select result ───────────────────────────────────────────────────────
  const handleSelect = useCallback(
    (result: NominatimResult) => {
      const lat = parseFloat(result.lat);
      const lng = parseFloat(result.lon);
      const address = result.display_name;

      setQuery(address);
      setSelectedLabel(address);
      setOpen(false);
      setResults([]);
      setError(null);
      onPlace({ lat, lng }, address);
    },
    [onPlace]
  );

  // ── Keyboard navigation ─────────────────────────────────────────────────
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (!open || results.length === 0) return;

      switch (e.key) {
        case "ArrowDown":
          e.preventDefault();
          setActiveIndex((i) => Math.min(i + 1, results.length - 1));
          break;
        case "ArrowUp":
          e.preventDefault();
          setActiveIndex((i) => Math.max(i - 1, 0));
          break;
        case "Enter":
          e.preventDefault();
          if (activeIndex >= 0 && results[activeIndex]) {
            handleSelect(results[activeIndex]);
          }
          break;
        case "Escape":
          setOpen(false);
          setActiveIndex(-1);
          inputRef.current?.blur();
          break;
        case "Tab":
          setOpen(false);
          break;
      }
    },
    [open, results, activeIndex, handleSelect]
  );

  // ── Scroll active option into view ──────────────────────────────────────
  useEffect(() => {
    if (activeIndex < 0 || !listRef.current) return;
    const item = listRef.current.children[activeIndex] as HTMLElement | undefined;
    item?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  // ── Click outside to close ──────────────────────────────────────────────
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      const target = e.target as Node;
      const insideWrapper = wrapperRef.current?.contains(target);
      const insideDropdown = listRef.current?.contains(target);
      if (!insideWrapper && !insideDropdown) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // ── Cleanup on unmount ──────────────────────────────────────────────────
  useEffect(() => {
    return () => {
      if (debounceTimer.current) clearTimeout(debounceTimer.current);
      abortRef.current?.abort();
    };
  }, []);

  const clear = () => {
    setQuery("");
    setSelectedLabel("");
    setResults([]);
    setOpen(false);
    setError(null);
    inputRef.current?.focus();
  };

  const displayValue = selectedLabel || query;

  // ─── Portal dropdown ─────────────────────────────────────────────────────
  const dropdown =
    open && mounted && dropdownRect
      ? createPortal(
          <ul
            ref={listRef}
            id={listboxId}
            role="listbox"
            aria-label="Search results"
            className="geo-search-dropdown"
            style={{
              position: "absolute",
              top: dropdownRect.top + 6,
              left: dropdownRect.left,
              width: dropdownRect.width,
              zIndex: 99999,
              maxHeight: 256,
              overflowY: "auto",
              background: "rgba(5,5,15,0.98)",
              backdropFilter: "blur(12px)",
              WebkitBackdropFilter: "blur(12px)",
              border: "1px solid #374151",
              borderRadius: "0.75rem",
              boxShadow: "0 25px 50px -12px rgba(0,0,0,0.8)",
              margin: 0,
              padding: 0,
              listStyle: "none",
            }}
          >
            {/* Error state */}
            {error && (
              <li className="flex items-center gap-2 px-4 py-3 text-xs text-red-400">
                <AlertCircle size={13} className="shrink-0" />
                {error}
              </li>
            )}

            {/* Empty state */}
            {!error && results.length === 0 && !loading && query.length >= MIN_CHARS && (
              <li className="flex items-center gap-2 px-4 py-3 text-xs" style={{ color: "#6b7280" }}>
                <MapPin size={13} className="shrink-0" />
                No results found for &ldquo;{query}&rdquo;
              </li>
            )}

            {/* Results */}
            {results.map((result, i) => {
              const isActive = i === activeIndex;
              const parts = result.display_name.split(", ");
              const mainLabel = parts[0];
              const subLabel = parts.slice(1, 3).join(", ");

              return (
                <li
                  key={result.place_id}
                  id={`${listboxId}-option-${i}`}
                  role="option"
                  aria-selected={isActive}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    handleSelect(result);
                  }}
                  onMouseEnter={() => setActiveIndex(i)}
                  style={{
                    display: "flex",
                    alignItems: "flex-start",
                    gap: "12px",
                    padding: "10px 16px",
                    cursor: "pointer",
                    fontSize: "0.75rem",
                    transition: "background 100ms",
                    background: isActive ? "rgba(229,29,42,0.15)" : "transparent",
                    color: isActive ? "#f1f5f9" : "#9ca3af",
                  }}
                >
                  <MapPin
                    size={13}
                    style={{
                      marginTop: 2,
                      flexShrink: 0,
                      color: isActive ? "#e51d2a" : "#6b7280",
                    }}
                  />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {mainLabel}
                    </div>
                    {subLabel && (
                      <div style={{ color: "#6b7280", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", marginTop: 2 }}>
                        {subLabel}
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>,
          document.body
        )
      : null;

  // ─── Render ──────────────────────────────────────────────────────────────

  return (
    <div
      ref={wrapperRef}
      className={`geo-search-root ${className}`}
      style={{ position: "relative" }}
    >
      {/* Input */}
      <div className="relative flex items-center">
        {loading ? (
          <Loader2
            size={16}
            className="absolute left-3.5 text-crimson-500 animate-spin pointer-events-none z-10"
            aria-hidden="true"
          />
        ) : (
          <Search
            size={16}
            className="absolute left-3.5 text-obsidian-400 pointer-events-none z-10"
            aria-hidden="true"
          />
        )}

        <input
          ref={inputRef}
          id={inputId}
          type="text"
          role="combobox"
          aria-autocomplete="list"
          aria-controls={listboxId}
          aria-expanded={open}
          aria-activedescendant={
            activeIndex >= 0 ? `${listboxId}-option-${activeIndex}` : undefined
          }
          value={displayValue}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          onFocus={() => results.length > 0 && setOpen(true)}
          placeholder={placeholder}
          className="input-base pl-10 pr-9 text-sm"
          autoComplete="off"
          spellCheck={false}
        />

        {displayValue && (
          <button
            type="button"
            onClick={clear}
            className="absolute right-3 text-obsidian-400 hover:text-obsidian-200
                       transition-colors z-10 p-0.5 rounded"
            aria-label="Clear search"
            tabIndex={0}
          >
            <X size={14} />
          </button>
        )}
      </div>

      {/* Portal dropdown — rendered to document.body, escapes all overflow clipping */}
      {dropdown}
    </div>
  );
}