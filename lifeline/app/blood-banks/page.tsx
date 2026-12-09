"use client";
import { useState, useCallback, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search, MapPin, Phone, Mail, Clock, X, Navigation, Plus, Pencil,
  Trash2, AlertTriangle, Droplets, ChevronDown, ChevronUp,
  Map, List, LocateFixed, SlidersHorizontal, Loader2
} from "lucide-react";
import dynamic from "next/dynamic";
import PageWrapper from "@/components/PageWrapper";
import PremiumCard from "@/components/PremiumCard";
import { useAuth } from "@/components/AuthContext";
import { useDB, BloodBank, BLOOD_TYPES, COMPONENTS } from "@/components/useDB";
import { useGeolocation, formatDistance } from "@/hooks/useGeolocation";
import { useNearbyBanks, NearbyBank } from "@/hooks/useNearbyBanks";
import type { LatLng } from "@/components/maps/LocationPicker";

// ── Dynamic imports (map components use browser APIs) ─────────────────────────
const BloodBankMap   = dynamic(() => import("@/components/maps/BloodBankMap"),   { ssr: false, loading: () => <MapSkeleton /> });
const LocationPicker = dynamic(() => import("@/components/maps/LocationPicker"), { ssr: false });
const GeoSearchBar   = dynamic(() => import("@/components/maps/GeoSearchBar"),   { ssr: false });

// ── Animations ────────────────────────────────────────────────────────────────
const stagger = { animate: { transition: { staggerChildren: 0.07 } } };
const fadeUp  = { initial: { opacity: 0, y: 20 }, animate: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] as const } } };

// ── Constants ─────────────────────────────────────────────────────────────────
const provinces = ["Northern Province","Central Province","Eastern Province","Western Province","North Central Province","Uva Province","Sabaragamuwa Province","North-Western Province","Southern Province"];
const districts = ["Colombo","Ratnapura","Kegalle","Gampaha","Kalutara","Kandy","Matale","NuwaraEliya","Galle","Hambantota","Matara","Jaffna","Mannar","Ampara","Batticaloa","Trincomalee","Badulla","Monaragala","Kurunegala","Anuradhapura","Polonnaruwa","Puttalam","Mullaitivu","Vavuniya"];
const RADIUS_OPTIONS = [5, 10, 25, 50] as const;
const capacityBadge = { High: "badge-high", Medium: "badge-medium", Low: "badge-low" };

const EMPTY_BANK: Omit<BloodBank, "id" | "createdAt" | "updatedAt"> = {
  name: "", address: "", phone: "", email: "", district: "", province: "",
  type: "Government", distance: "", hours: "24/7", capacity: "High",
};

interface StockRow { type: string; component: string; units: number; maxUnits: number; }

// ── Page component ────────────────────────────────────────────────────────────
export default function BloodBanksPage() {
  const { isAdmin, sendNotificationToAll } = useAuth();
  const { banks, stock, addBank, updateBank, deleteBank, exportToCSV, exportToPDF } = useDB();

  // ── View mode ──────────────────────────────────────────────────────────────
  const [viewMode, setViewMode] = useState<"list" | "map">("list");

  // ── Geolocation ───────────────────────────────────────────────────────────
  const { position: userPos, error: geoError, loading: geoLoading, retry: retryGeo } = useGeolocation();

  // ── Nearby search state ───────────────────────────────────────────────────
  const [nearbyEnabled, setNearbyEnabled] = useState(false);
  const [radius,        setRadius]        = useState<number>(10);
  const [mapCenter,     setMapCenter]     = useState<{ lat: number; lng: number } | null>(null);

  const { banks: nearbyBanks, loading: nearbyLoading } = useNearbyBanks({
    position: mapCenter ?? userPos,
    radius,
    enabled:  nearbyEnabled,
  });

  // ── Filters ───────────────────────────────────────────────────────────────
  const [province,    setProvince]    = useState("");
  const [district,    setDistrict]    = useState("");
  const [query,       setQuery]       = useState("");
  const [bgFilter,    setBgFilter]    = useState("");
  const [showFilters, setShowFilters] = useState(false);

  // ── Add / Edit modal ──────────────────────────────────────────────────────
  const [showForm,         setShowForm]         = useState(false);
  const [editId,           setEditId]           = useState<string | null>(null);
  const [formData,         setFormData]         = useState<Omit<BloodBank, "id" | "createdAt" | "updatedAt">>(EMPTY_BANK);
  const [formLocation,     setFormLocation]     = useState<LatLng | null>(null);
  const [stockRows,        setStockRows]        = useState<StockRow[]>([
    { type: "O+", component: "Whole Blood", units: 50, maxUnits: 200 },
    { type: "A+", component: "Whole Blood", units: 40, maxUnits: 150 },
  ]);
  const [showStockSection, setShowStockSection] = useState(true);

  // ── Delete confirm ────────────────────────────────────────────────────────
  const [deleteId, setDeleteId] = useState<string | null>(null);

  // ── Filtered list ─────────────────────────────────────────────────────────
  const displayBanks = useMemo((): NearbyBank[] => {
    const source = nearbyEnabled ? nearbyBanks : (banks as NearbyBank[]);
    return source.filter((b) => {
      if (province  && b.province  !== province)  return false;
      if (district  && b.district  !== district)  return false;
      if (query     && !b.name.toLowerCase().includes(query.toLowerCase()) && !b.address.toLowerCase().includes(query.toLowerCase())) return false;
      if (bgFilter) {
        const s = stock.filter((s) => s.bankId === b.id && s.type === bgFilter && s.units > 0);
        if (!s.length) return false;
      }
      return true;
    });
  }, [nearbyEnabled, nearbyBanks, banks, province, district, query, bgFilter, stock]);

  // ── Handlers ──────────────────────────────────────────────────────────────
  function openAdd() {
    setFormData(EMPTY_BANK);
    setFormLocation(null);
    setStockRows([
      { type: "O+", component: "Whole Blood", units: 50, maxUnits: 200 },
      { type: "A+", component: "Whole Blood", units: 40, maxUnits: 150 },
    ]);
    setShowStockSection(true);
    setEditId(null);
    setShowForm(true);
  }

  function openEdit(b: BloodBank & { location?: { coordinates: [number, number] } }) {
    setFormData({ name: b.name, address: b.address, phone: b.phone, email: b.email,
                  district: b.district, province: b.province, type: b.type,
                  distance: b.distance, hours: b.hours, capacity: b.capacity });
    if (b.location?.coordinates) {
      const [lng, lat] = b.location.coordinates;
      setFormLocation({ lat, lng });
    } else {
      setFormLocation(null);
    }
    setStockRows([]);
    setShowStockSection(false);
    setEditId(b.id);
    setShowForm(true);
  }

  function addStockRow()                                  { setStockRows(r => [...r, { type: "B+", component: "Plasma", units: 30, maxUnits: 100 }]); }
  function removeStockRow(i: number)                      { setStockRows(r => r.filter((_, idx) => idx !== i)); }
  function updateStockRow(i: number, field: keyof StockRow, val: string | number) {
    setStockRows(r => r.map((row, idx) => idx === i ? { ...row, [field]: val } : row));
  }

  async function saveBank() {
    if (!formData.name || !formData.address || !formData.district || !formData.province) return;
    const payload = {
      ...formData,
      ...(formLocation ? { lat: formLocation.lat, lng: formLocation.lng } : {}),
    };
    if (editId) {
      await updateBank(editId, payload);
      sendNotificationToAll("Blood Bank Updated", `${formData.name} has been updated.`);
    } else {
      const validStock = stockRows.filter(s => s.type && s.component && s.maxUnits > 0);
      await addBank(payload as any, validStock);
      sendNotificationToAll("New Blood Bank Added", `${formData.name} (${formData.district}) has been added.`);
    }
    setShowForm(false);
    setEditId(null);
  }

  async function confirmDelete() {
    if (!deleteId) return;
    const bank = banks.find(b => b.id === deleteId);
    await deleteBank(deleteId);
    if (bank) sendNotificationToAll("Blood Bank Removed", `${bank.name} has been removed.`);
    setDeleteId(null);
  }

  const handleMapPlace = useCallback((pos: { lat: number; lng: number }) => {
    setMapCenter(pos);
    if (!nearbyEnabled) setNearbyEnabled(true);
  }, [nearbyEnabled]);

  const inputCls = "w-full px-3 py-2 rounded-xl border border-obsidian-200 dark:border-obsidian-700 bg-white dark:bg-obsidian-900 text-obsidian-900 dark:text-obsidian-100 text-sm focus:outline-none focus:ring-2 focus:ring-crimson-500 transition-all";

  return (
    <PageWrapper>
      <div className="bg-white dark:bg-obsidian-950 min-h-screen">

        {/* ── Hero ── */}
        <div className="bg-gradient-to-br from-obsidian-950 to-obsidian-900 py-14 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-72 h-72 bg-emerald-600/8 rounded-full blur-[80px]" />
          <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <motion.div variants={stagger} initial="initial" animate="animate">
              <motion.p variants={fadeUp} className="text-xs font-semibold text-emerald-400 uppercase tracking-widest mb-3">Directory</motion.p>
              <motion.h1 variants={fadeUp} className="text-4xl font-bold text-white mb-2" style={{ fontFamily: "Syne,sans-serif" }}>Blood Bank Directory</motion.h1>
              <motion.p variants={fadeUp} className="text-obsidian-300 mb-6">Find the nearest blood bank with real-time capacity, live distance, and interactive map.</motion.p>

              {/* View toggle */}
              <motion.div variants={fadeUp} className="flex items-center gap-2">
                <div className="flex items-center bg-obsidian-800/60 rounded-xl p-1 border border-obsidian-700">
                  {([["list", List, "List View"], ["map", Map, "Map View"]] as const).map(([mode, Icon, label]) => (
                    <button
                      key={mode}
                      onClick={() => setViewMode(mode)}
                      className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                        viewMode === mode
                          ? "bg-crimson-600 text-white shadow-glow-red"
                          : "text-obsidian-400 hover:text-obsidian-200"
                      }`}
                    >
                      <Icon size={14} />{label}
                    </button>
                  ))}
                </div>

                {/* Nearby toggle */}
                <button
                  onClick={() => {
                    if (!nearbyEnabled) { setNearbyEnabled(true); if (viewMode === "list") setViewMode("map"); }
                    else setNearbyEnabled(false);
                  }}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium border transition-all ${
                    nearbyEnabled
                      ? "bg-blue-600 text-white border-blue-500"
                      : "bg-obsidian-800/60 text-obsidian-400 border-obsidian-700 hover:text-obsidian-200"
                  }`}
                >
                  {geoLoading
                    ? <Loader2 size={14} className="animate-spin" />
                    : <LocateFixed size={14} />}
                  {nearbyEnabled ? `Within ${radius} km` : "Nearby Search"}
                </button>
              </motion.div>
            </motion.div>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">

          {/* ── Geolocation error banner ── */}
          {geoError && (
            <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}
              className="flex items-center justify-between gap-3 mb-5 p-3.5 bg-amber-950/30 border border-amber-800 rounded-xl text-sm text-amber-400">
              <div className="flex items-center gap-2">
                <AlertTriangle size={15} />
                {geoError === "PERMISSION_DENIED"
                  ? "Location access denied. Enable it in browser settings to use nearby search."
                  : geoError === "UNSUPPORTED"
                  ? "Your browser doesn't support geolocation."
                  : "Unable to detect your location. Check your connection."}
              </div>
              <button onClick={retryGeo} className="shrink-0 text-xs underline hover:no-underline">Retry</button>
            </motion.div>
          )}

          {/* ── Search & Filters ── */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
            className="bg-white dark:bg-obsidian-900 border border-obsidian-100 dark:border-obsidian-800 rounded-2xl p-5 mb-5 shadow-sm">

            <div className="flex items-center justify-between gap-3 mb-4">
              <h2 className="font-bold text-obsidian-900 dark:text-white text-sm" style={{ fontFamily: "Syne,sans-serif" }}>
                Search & Filter
              </h2>
              <button
                onClick={() => setShowFilters(f => !f)}
                className={`flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border transition-colors ${
                  showFilters
                    ? "bg-crimson-50 dark:bg-crimson-950/40 text-crimson-600 dark:text-crimson-400 border-crimson-200 dark:border-crimson-800"
                    : "border-obsidian-200 dark:border-obsidian-700 text-obsidian-500 hover:text-obsidian-700"
                }`}
              >
                <SlidersHorizontal size={12} /> Filters {showFilters ? "▲" : "▼"}
              </button>
            </div>

            {/* Primary search row */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="relative">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-obsidian-400" />
                <input type="text" value={query} onChange={e => setQuery(e.target.value)}
                  placeholder="Search by name or address…"
                  className="input-base pl-10 text-sm w-full" />
              </div>
              <select value={province} onChange={e => setProvince(e.target.value)} className="input-base text-sm">
                <option value="">All Provinces</option>{provinces.map(p => <option key={p}>{p}</option>)}
              </select>
              <select value={district} onChange={e => setDistrict(e.target.value)} className="input-base text-sm">
                <option value="">All Districts</option>{districts.map(d => <option key={d}>{d}</option>)}
              </select>
            </div>

            {/* Advanced filters */}
            <AnimatePresence>
              {showFilters && (
                <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                  <div className="pt-4 mt-4 border-t border-obsidian-100 dark:border-obsidian-800 grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {/* Blood group filter */}
                    <div>
                      <label className="block text-xs text-obsidian-500 mb-1.5 font-medium">Blood Group Available</label>
                      <select value={bgFilter} onChange={e => setBgFilter(e.target.value)} className="input-base text-sm">
                        <option value="">Any blood group</option>
                        {BLOOD_TYPES.map(t => <option key={t}>{t}</option>)}
                      </select>
                    </div>

                    {/* Nearby radius */}
                    <div>
                      <label className="block text-xs text-obsidian-500 mb-1.5 font-medium">Search Radius</label>
                      <div className="flex gap-1.5">
                        {RADIUS_OPTIONS.map(r => (
                          <button
                            key={r}
                            onClick={() => { setRadius(r); if (!nearbyEnabled) setNearbyEnabled(true); }}
                            className={`flex-1 py-2 rounded-lg text-xs font-semibold border transition-all ${
                              radius === r && nearbyEnabled
                                ? "bg-crimson-600 text-white border-crimson-500"
                                : "border-obsidian-200 dark:border-obsidian-700 text-obsidian-600 dark:text-obsidian-400 hover:border-crimson-400"
                            }`}
                          >
                            {r} km
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* GeoSearch */}
                    <div>
                      <label className="block text-xs text-obsidian-500 mb-1.5 font-medium">Search by Location</label>
                      <GeoSearchBar
                        onPlace={handleMapPlace}
                        placeholder="Search a city or place…"
                        className="w-full"
                      />
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Active filters */}
            {(province || district || query || bgFilter || nearbyEnabled) && (
              <div className="flex flex-wrap items-center gap-2 mt-4 pt-4 border-t border-obsidian-100 dark:border-obsidian-800">
                {[
                  province    && { label: province,            clear: () => setProvince("") },
                  district    && { label: district,            clear: () => setDistrict("") },
                  query       && { label: `"${query}"`,        clear: () => setQuery("") },
                  bgFilter    && { label: `Blood: ${bgFilter}`, clear: () => setBgFilter("") },
                  nearbyEnabled && { label: `Within ${radius} km`, clear: () => setNearbyEnabled(false) },
                ].filter(Boolean).map((tag: any, i) => (
                  <span key={i} className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-crimson-50 dark:bg-crimson-950/40 text-crimson-700 dark:text-crimson-400 border border-crimson-200 dark:border-crimson-800 text-xs font-medium">
                    {tag.label}
                    <button onClick={tag.clear}><X size={10} /></button>
                  </span>
                ))}
                <button onClick={() => { setProvince(""); setDistrict(""); setQuery(""); setBgFilter(""); setNearbyEnabled(false); }}
                  className="text-xs text-obsidian-500 hover:text-obsidian-700 dark:hover:text-obsidian-300 underline">
                  Clear all
                </button>
              </div>
            )}
          </motion.div>

          {/* ── Actions row ── */}
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <h2 className="text-lg font-bold text-obsidian-900 dark:text-white" style={{ fontFamily: "Syne,sans-serif" }}>
              {nearbyEnabled ? "Nearby Blood Banks" : "Results"}
              {" "}<span className="text-obsidian-400 font-normal text-base">({displayBanks.length})</span>
              {nearbyLoading && <Loader2 size={14} className="inline ml-2 animate-spin text-crimson-500" />}
            </h2>
            <div className="flex items-center gap-2 flex-wrap">
              <button onClick={() => exportToCSV(displayBanks, "blood-banks")}
                className="flex items-center gap-1.5 px-3 py-2 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 rounded-lg text-xs font-medium hover:bg-emerald-100 transition-colors">
                Export CSV
              </button>
              <button onClick={() => exportToPDF("Blood Bank Directory", displayBanks)}
                className="flex items-center gap-1.5 px-3 py-2 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-800 rounded-lg text-xs font-medium hover:bg-red-100 transition-colors">
                Export PDF
              </button>
              {isAdmin && (
                <motion.button whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }} onClick={openAdd}
                  className="flex items-center gap-1.5 px-4 py-2 bg-crimson-600 hover:bg-crimson-700 text-white rounded-xl text-sm font-semibold shadow-glow-red transition-all">
                  <Plus size={16} /> Add Blood Bank
                </motion.button>
              )}
            </div>
          </div>

          {/* ── MAP VIEW ── */}
          {viewMode === "map" && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mb-8">
              <div style={{ height: 600 }}>
                <BloodBankMap
                  banks={displayBanks}
                  userPosition={userPos}
                  stock={stock}
                  className="h-full"
                />
              </div>

              {/* Nearby bank list beneath map */}
              {nearbyEnabled && displayBanks.length > 0 && (
                <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {displayBanks.slice(0, 6).map((b) => (
                    <NearbyBankCard key={b.id} bank={b} stock={stock.filter(s => s.bankId === b.id)} />
                  ))}
                </div>
              )}
            </motion.div>
          )}

          {/* ── LIST VIEW ── */}
          {viewMode === "list" && (
            <AnimatePresence mode="wait">
              <motion.div key={JSON.stringify(displayBanks.map(b => b.id))} initial="initial" animate="animate" variants={stagger}
                className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {displayBanks.map((b) => {
                  const bankStock = stock.filter(s => s.bankId === b.id);
                  return (
                    <motion.div key={b.id} variants={fadeUp}>
                      <PremiumCard modalContent={
                        <BankModalContent bank={b} stock={bankStock} userPos={userPos} />
                      }>
                        <BankCard
                          bank={b}
                          stock={bankStock}
                          isAdmin={isAdmin}
                          userPos={userPos}
                          onEdit={() => openEdit(b as any)}
                          onDelete={() => setDeleteId(b.id)}
                        />
                      </PremiumCard>
                    </motion.div>
                  );
                })}
              </motion.div>
            </AnimatePresence>
          )}

          {displayBanks.length === 0 && !nearbyLoading && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center py-16 text-obsidian-400">
              <MapPin className="w-12 h-12 mx-auto mb-4 opacity-30" />
              <p className="font-medium">
                {nearbyEnabled ? `No blood banks found within ${radius} km` : "No blood banks found"}
              </p>
              <p className="text-sm mt-1">
                {nearbyEnabled ? "Try increasing the search radius." : "Try adjusting your filters."}
              </p>
            </motion.div>
          )}
        </div>
      </div>

      {/* ── Add / Edit Modal ── */}
      <AnimatePresence>
        {showForm && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowForm(false)} />
            <motion.div initial={{ opacity: 0, scale: 0.92, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.92, y: 20 }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              className="relative bg-white dark:bg-obsidian-900 border border-obsidian-100 dark:border-obsidian-700 rounded-2xl shadow-2xl max-w-2xl w-full max-h-[92vh] overflow-y-auto z-10 p-6">

              <h3 className="text-xl font-bold text-obsidian-900 dark:text-white mb-5" style={{ fontFamily: "Syne,sans-serif" }}>
                {editId ? "Edit Blood Bank" : "Add New Blood Bank"}
              </h3>

              {/* Bank details */}
              <div className="space-y-3 mb-5">
                <div>
                  <label className="block text-xs font-medium text-obsidian-600 dark:text-obsidian-400 mb-1">Blood Bank Name *</label>
                  <input className={inputCls} value={formData.name} onChange={e => setFormData(f => ({ ...f, name: e.target.value }))} placeholder="e.g. General Hospital Blood Bank" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-obsidian-600 dark:text-obsidian-400 mb-1">Full Address *</label>
                  <input className={inputCls} value={formData.address} onChange={e => setFormData(f => ({ ...f, address: e.target.value }))} placeholder="Street address" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div><label className="block text-xs font-medium text-obsidian-600 dark:text-obsidian-400 mb-1">Phone</label>
                    <input className={inputCls} value={formData.phone} onChange={e => setFormData(f => ({ ...f, phone: e.target.value }))} placeholder="011-xxx-xxxx" /></div>
                  <div><label className="block text-xs font-medium text-obsidian-600 dark:text-obsidian-400 mb-1">Email</label>
                    <input type="email" className={inputCls} value={formData.email} onChange={e => setFormData(f => ({ ...f, email: e.target.value }))} placeholder="contact@hospital.lk" /></div>
                  <div><label className="block text-xs font-medium text-obsidian-600 dark:text-obsidian-400 mb-1">Province *</label>
                    <select className={inputCls} value={formData.province} onChange={e => setFormData(f => ({ ...f, province: e.target.value }))}>
                      <option value="">Select province</option>{provinces.map(p => <option key={p}>{p}</option>)}
                    </select></div>
                  <div><label className="block text-xs font-medium text-obsidian-600 dark:text-obsidian-400 mb-1">District *</label>
                    <select className={inputCls} value={formData.district} onChange={e => setFormData(f => ({ ...f, district: e.target.value }))}>
                      <option value="">Select district</option>{districts.map(d => <option key={d}>{d}</option>)}
                    </select></div>
                  <div><label className="block text-xs font-medium text-obsidian-600 dark:text-obsidian-400 mb-1">Type</label>
                    <select className={inputCls} value={formData.type} onChange={e => setFormData(f => ({ ...f, type: e.target.value as "Government" | "Private" }))}>
                      <option>Government</option><option>Private</option>
                    </select></div>
                  <div><label className="block text-xs font-medium text-obsidian-600 dark:text-obsidian-400 mb-1">Capacity</label>
                    <select className={inputCls} value={formData.capacity} onChange={e => setFormData(f => ({ ...f, capacity: e.target.value as "High" | "Medium" | "Low" }))}>
                      <option>High</option><option>Medium</option><option>Low</option>
                    </select></div>
                  <div><label className="block text-xs font-medium text-obsidian-600 dark:text-obsidian-400 mb-1">Distance (legacy)</label>
                    <input className={inputCls} value={formData.distance} onChange={e => setFormData(f => ({ ...f, distance: e.target.value }))} placeholder="e.g. 2.4 km" /></div>
                  <div><label className="block text-xs font-medium text-obsidian-600 dark:text-obsidian-400 mb-1">Operating Hours</label>
                    <input className={inputCls} value={formData.hours} onChange={e => setFormData(f => ({ ...f, hours: e.target.value }))} placeholder="e.g. 24/7 or 8am–8pm" /></div>
                </div>
              </div>

              {/* ── Location Picker ── */}
              <div className="mb-5">
                <label className="block text-xs font-medium text-obsidian-600 dark:text-obsidian-400 mb-2 flex items-center gap-1.5">
                  <MapPin size={12} className="text-crimson-500" />
                  Location on Map {formLocation && <span className="text-emerald-500">✓ Set</span>}
                </label>
                <LocationPicker
                  value={formLocation}
                  onChange={(pos, addr) => {
                    setFormLocation(pos);
                    if (addr && !formData.address) setFormData(f => ({ ...f, address: addr as any }));
                  }}
                  placeholder="Search or click on map to set location…"
                />
                <p className="text-xs text-obsidian-400 mt-1.5">
                  Setting the map location enables distance-based search and map display.
                </p>
              </div>

              {/* Blood stock section — new banks only */}
              {!editId && (
                <div className="border border-obsidian-200 dark:border-obsidian-700 rounded-xl overflow-hidden mb-5">
                  <button type="button" onClick={() => setShowStockSection(s => !s)}
                    className="w-full flex items-center justify-between px-4 py-3 bg-obsidian-50 dark:bg-obsidian-800 hover:bg-obsidian-100 dark:hover:bg-obsidian-700 transition-colors">
                    <div className="flex items-center gap-2">
                      <Droplets className="w-4 h-4 text-crimson-500" />
                      <span className="text-sm font-semibold text-obsidian-900 dark:text-white">Initial Blood Stock</span>
                      <span className="text-xs text-obsidian-500">({stockRows.length} entr{stockRows.length === 1 ? "y" : "ies"})</span>
                    </div>
                    {showStockSection ? <ChevronUp size={15} className="text-obsidian-400" /> : <ChevronDown size={15} className="text-obsidian-400" />}
                  </button>

                  {showStockSection && (
                    <div className="p-4 space-y-3">
                      {stockRows.map((row, i) => (
                        <div key={i} className="grid grid-cols-12 gap-2 items-center">
                          <div className="col-span-3">
                            <select className={inputCls + " text-xs py-1.5"} value={row.type} onChange={e => updateStockRow(i, "type", e.target.value)}>
                              {BLOOD_TYPES.map(t => <option key={t}>{t}</option>)}
                            </select>
                          </div>
                          <div className="col-span-3">
                            <select className={inputCls + " text-xs py-1.5"} value={row.component} onChange={e => updateStockRow(i, "component", e.target.value)}>
                              {COMPONENTS.map(c => <option key={c}>{c}</option>)}
                            </select>
                          </div>
                          <div className="col-span-2">
                            <input type="number" min={0} className={inputCls + " text-xs py-1.5"} value={row.units} onChange={e => updateStockRow(i, "units", parseInt(e.target.value) || 0)} />
                          </div>
                          <div className="col-span-2">
                            <input type="number" min={1} className={inputCls + " text-xs py-1.5"} value={row.maxUnits} onChange={e => updateStockRow(i, "maxUnits", parseInt(e.target.value) || 100)} />
                          </div>
                          <div className="col-span-2 flex items-center gap-1">
                            <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full ${row.units >= row.maxUnits * 0.7 ? "badge-high" : row.units >= row.maxUnits * 0.35 ? "badge-medium" : "badge-low"}`}>
                              {row.units >= row.maxUnits * 0.7 ? "High" : row.units >= row.maxUnits * 0.35 ? "Med" : "Low"}
                            </span>
                            <button onClick={() => removeStockRow(i)} className="p-1 rounded text-red-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors">
                              <X size={13} />
                            </button>
                          </div>
                        </div>
                      ))}
                      <button onClick={addStockRow} className="flex items-center gap-1.5 text-sm text-crimson-600 dark:text-crimson-400 font-medium hover:text-crimson-700 transition-colors">
                        <Plus size={14} /> Add stock entry
                      </button>
                    </div>
                  )}
                </div>
              )}

              <div className="flex items-center gap-3">
                <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} onClick={saveBank}
                  className="flex-1 py-3 bg-crimson-600 hover:bg-crimson-700 text-white font-semibold rounded-xl text-sm transition-colors shadow-glow-red">
                  {editId ? "Update Blood Bank" : `Add Bank${stockRows.length > 0 ? ` + ${stockRows.length} Stock Entr${stockRows.length === 1 ? "y" : "ies"}` : ""}`}
                </motion.button>
                <button onClick={() => setShowForm(false)} className="px-5 py-3 bg-obsidian-100 dark:bg-obsidian-800 text-obsidian-700 dark:text-obsidian-300 rounded-xl text-sm font-medium hover:bg-obsidian-200 dark:hover:bg-obsidian-700 transition-colors">
                  Cancel
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Delete Confirm ── */}
      <AnimatePresence>
        {deleteId && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setDeleteId(null)} />
            <motion.div initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.92 }}
              className="relative bg-white dark:bg-obsidian-900 border border-obsidian-100 dark:border-obsidian-700 rounded-2xl p-6 max-w-sm w-full z-10 shadow-2xl text-center">
              <div className="w-14 h-14 rounded-2xl bg-red-100 dark:bg-red-950/40 flex items-center justify-center mx-auto mb-4">
                <AlertTriangle className="w-7 h-7 text-red-600 dark:text-red-400" />
              </div>
              <h3 className="text-lg font-bold text-obsidian-900 dark:text-white mb-2" style={{ fontFamily: "Syne,sans-serif" }}>Delete Blood Bank?</h3>
              <p className="text-sm text-obsidian-500 dark:text-obsidian-400 mb-2">This will permanently remove the blood bank and <strong>all its blood stock entries</strong>.</p>
              <div className="flex gap-3 mt-5">
                <button onClick={confirmDelete} className="flex-1 py-2.5 bg-red-600 hover:bg-red-700 text-white font-semibold rounded-xl text-sm transition-colors">Delete</button>
                <button onClick={() => setDeleteId(null)} className="flex-1 py-2.5 bg-obsidian-100 dark:bg-obsidian-800 text-obsidian-700 dark:text-obsidian-300 rounded-xl text-sm font-medium hover:bg-obsidian-200 dark:hover:bg-obsidian-700 transition-colors">Cancel</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </PageWrapper>
  );
}

// ── Sub-components ────────────────────────────────────────────────────────────

function BankCard({ bank, stock: bankStock, isAdmin, userPos, onEdit, onDelete }: {
  bank: NearbyBank; stock: any[]; isAdmin: boolean;
  userPos: { lat: number; lng: number } | null;
  onEdit: () => void; onDelete: () => void;
}) {
  const liveDistance = useMemo(() => {
    if (!userPos || !bank.location?.coordinates) return null;
    const [lng, lat] = bank.location.coordinates;
    const { distanceKm: calc } = require("@/hooks/useGeolocation");
    return formatDistance(calc(userPos.lat, userPos.lng, lat, lng));
  }, [userPos, bank]);

  const dist = liveDistance ?? (bank.distanceKm != null ? formatDistance(bank.distanceKm) : bank.distance);
  const cap  = bank.capacity as keyof typeof capacityBadge;

  return (
    <div className="p-5">
      <div className="flex items-start justify-between mb-3">
        <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 flex items-center justify-center shrink-0">
          <MapPin className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
        </div>
        <div className="flex items-center gap-1.5">
          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${capacityBadge[cap]}`}>{bank.capacity}</span>
          {isAdmin && (
            <div className="flex items-center gap-1" onClick={e => e.stopPropagation()}>
              <button onClick={onEdit}   className="p-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 hover:bg-blue-100 transition-colors"><Pencil size={12} /></button>
              <button onClick={onDelete} className="p-1.5 rounded-lg bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 hover:bg-red-100 transition-colors"><Trash2 size={12} /></button>
            </div>
          )}
        </div>
      </div>
      <h3 className="font-bold text-obsidian-900 dark:text-white mb-1 text-sm leading-tight" style={{ fontFamily: "Syne,sans-serif" }}>{bank.name}</h3>
      <p className="text-xs text-obsidian-400 mb-2 leading-relaxed">{bank.address}</p>
      <div className="flex items-center gap-3 text-xs text-obsidian-500 dark:text-obsidian-400 mb-3">
        {dist && <span className={`flex items-center gap-1 ${liveDistance ? "text-blue-500 dark:text-blue-400 font-medium" : ""}`}><Navigation size={11} />{dist}</span>}
        <span className="flex items-center gap-1"><Clock size={11} />{bank.hours}</span>
      </div>
      {bankStock.length > 0 ? (
        <div className="flex flex-wrap gap-1 pt-2 border-t border-obsidian-100 dark:border-obsidian-700">
          {bankStock.slice(0, 4).map((s: any) => (
            <span key={s.id} className={`text-[10px] px-1.5 py-0.5 rounded-full font-mono font-bold ${s.status === "high" ? "badge-high" : s.status === "medium" ? "badge-medium" : "badge-low"}`}>
              {s.type}
            </span>
          ))}
          {bankStock.length > 4 && <span className="text-[10px] text-obsidian-400">+{bankStock.length - 4} more</span>}
        </div>
      ) : (
        <p className="text-[10px] text-obsidian-400 italic pt-2 border-t border-obsidian-100 dark:border-obsidian-700">No stock entries yet</p>
      )}
    </div>
  );
}

function BankModalContent({ bank, stock, userPos }: { bank: NearbyBank; stock: any[]; userPos: { lat: number; lng: number } | null }) {
  const dist = bank.distanceKm != null ? formatDistance(bank.distanceKm) : bank.distance;
  const cap  = bank.capacity as keyof typeof capacityBadge;
  const dirUrl = bank.location?.coordinates
    ? `https://www.google.com/maps/dir/?api=1&destination=${bank.location.coordinates[1]},${bank.location.coordinates[0]}&travelmode=driving`
    : null;

  return (
    <div className="p-6">
      <div className="flex items-center gap-2 mb-3">
        <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${capacityBadge[cap]}`}>{bank.capacity} Capacity</span>
        <span className="text-xs px-2.5 py-1 rounded-full bg-obsidian-100 dark:bg-obsidian-800 text-obsidian-600 dark:text-obsidian-300 font-medium">{bank.type}</span>
      </div>
      <h3 className="text-xl font-bold text-obsidian-900 dark:text-white mb-4" style={{ fontFamily: "Syne,sans-serif" }}>{bank.name}</h3>
      <div className="space-y-3 mb-5">
        {[
          [MapPin, bank.address],
          [Phone, bank.phone],
          [Mail, bank.email],
          [Clock, bank.hours],
          [Navigation, dist ? `${dist} away` : null],
        ].filter(([, v]) => v).map(([Icon, val]: any, i) => (
          <div key={i} className="flex items-start gap-3">
            <Icon className="w-4 h-4 text-crimson-500 shrink-0 mt-0.5" />
            <span className="text-sm text-obsidian-700 dark:text-obsidian-300">{val}</span>
          </div>
        ))}
      </div>

      {dirUrl && (
        <a href={dirUrl} target="_blank" rel="noopener noreferrer"
          className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-crimson-600 hover:bg-crimson-500 text-white text-sm font-semibold mb-5 transition-colors">
          <Navigation size={15} /> Get Directions in Google Maps
        </a>
      )}

      {stock.length > 0 && (
        <div className="border-t border-obsidian-100 dark:border-obsidian-700 pt-4">
          <p className="text-xs font-semibold text-obsidian-500 dark:text-obsidian-400 uppercase tracking-wider mb-3 flex items-center gap-1.5">
            <Droplets className="w-3.5 h-3.5 text-crimson-500" /> Blood Stock ({stock.length})
          </p>
          <div className="space-y-2">
            {stock.map((s: any) => {
              const pct = Math.round((s.units / s.maxUnits) * 100);
              return (
                <div key={s.id} className="flex items-center gap-3 p-2.5 bg-obsidian-50 dark:bg-obsidian-800 rounded-xl">
                  <span className="w-9 h-9 rounded-full bg-crimson-100 dark:bg-crimson-950/60 flex items-center justify-center text-crimson-700 dark:text-crimson-400 font-bold text-xs font-mono shrink-0">{s.type}</span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-medium text-obsidian-800 dark:text-obsidian-200">{s.component}</span>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${s.status === "high" ? "badge-high" : s.status === "medium" ? "badge-medium" : "badge-low"}`}>{s.units}/{s.maxUnits}</span>
                    </div>
                    <div className="h-1.5 bg-obsidian-200 dark:bg-obsidian-600 rounded-full overflow-hidden">
                      <div className={`h-full rounded-full ${s.status === "high" ? "bg-emerald-500" : s.status === "medium" ? "bg-amber-500" : "bg-red-500"}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function NearbyBankCard({ bank, stock }: { bank: NearbyBank; stock: any[] }) {
  const cap = bank.capacity as keyof typeof capacityBadge;
  const dirUrl = bank.location?.coordinates
    ? `https://www.google.com/maps/dir/?api=1&destination=${bank.location.coordinates[1]},${bank.location.coordinates[0]}&travelmode=driving`
    : null;

  return (
    <div className="bg-white dark:bg-obsidian-900 border border-obsidian-100 dark:border-obsidian-800 rounded-xl p-4">
      <div className="flex items-start justify-between mb-2">
        <h3 className="font-semibold text-obsidian-900 dark:text-white text-sm leading-snug pr-2">{bank.name}</h3>
        <span className={`shrink-0 text-xs px-2 py-0.5 rounded-full font-medium ${capacityBadge[cap]}`}>{bank.capacity}</span>
      </div>
      <p className="text-xs text-obsidian-400 mb-2">{bank.address}</p>
      <div className="flex items-center justify-between">
        <span className="text-xs text-blue-500 dark:text-blue-400 font-semibold flex items-center gap-1">
          <Navigation size={10} />{formatDistance(bank.distanceKm)}
        </span>
        {dirUrl && (
          <a href={dirUrl} target="_blank" rel="noopener noreferrer"
            className="text-xs text-crimson-500 hover:text-crimson-400 font-medium flex items-center gap-0.5">
            Directions <Navigation size={9} />
          </a>
        )}
      </div>
    </div>
  );
}

function MapSkeleton() {
  return (
    <div className="w-full h-full min-h-[480px] rounded-2xl bg-obsidian-100 dark:bg-obsidian-900 border border-obsidian-200 dark:border-obsidian-700 flex items-center justify-center">
      <div className="flex flex-col items-center gap-3 text-obsidian-400">
        <Loader2 size={28} className="animate-spin text-crimson-500" />
        <p className="text-sm">Loading map…</p>
      </div>
    </div>
  );
}
