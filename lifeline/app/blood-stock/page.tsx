"use client";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Search, Droplets, X, TrendingUp, TrendingDown, Minus, Pencil } from "lucide-react";
import PageWrapper from "@/components/PageWrapper";
import PremiumCard from "@/components/PremiumCard";
import { useAuth } from "@/components/AuthContext";
import { useDB, BloodStock } from "@/components/useDB";

const stagger = { animate: { transition: { staggerChildren: 0.06 } } };
const fadeUp = { initial: { opacity: 0, y: 20 }, animate: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] as const } } };

const provinces = ["Northern Province","Central Province","Eastern Province","Western Province","North Central Province","Uva Province","Sabaragamuwa Province","North-Western Province","Southern Province"];
const districts = ["Colombo","Ratnapura","Kegalle","Gampaha","Kalutara","Kandy","Matale","NuwaraEliya","Galle","Hambantota","Matara","Jaffna","Mannar","Ampara","Batticaloa","Trincomalee","Badulla","Monaragala","Kurunegala","Anuradhapura","Polonnaruwa","Puttalam","Mullaitivu","Vavuniya"];
const bloodGroups = ["A+","A-","B+","B-","O+","O-","AB+","AB-"];
const components = ["Whole Blood","Plasma","Platelets","RBC"];
const statusBadge = { high: "badge-high", medium: "badge-medium", low: "badge-low" };
const barColor = { high: "bg-emerald-500", medium: "bg-amber-500", low: "bg-red-500" };

export default function BloodStockPage() {
  const { isAdmin, sendNotificationToAll } = useAuth();
  const { stock, updateStock, exportToCSV, exportToPDF } = useDB();
  const [province, setProvince] = useState("");
  const [district, setDistrict] = useState("");
  const [blood, setBlood] = useState("");
  const [component, setComponent] = useState("");
  const [editItem, setEditItem] = useState<BloodStock | null>(null);
  const [editUnits, setEditUnits] = useState(0);

  const results = stock.filter(r => {
    if (province && r.province !== province) return false;
    if (district && r.district !== district) return false;
    if (blood && r.type !== blood) return false;
    if (component && r.component !== component) return false;
    return true;
  });

  function saveStock() {
    if (!editItem) return;
    const status = editUnits >= editItem.maxUnits * 0.7 ? "high" : editUnits >= editItem.maxUnits * 0.35 ? "medium" : "low";
    updateStock(editItem.id, { units: editUnits, status });
    if (status === "low") sendNotificationToAll(`Low Stock Alert: ${editItem.type}`, `${editItem.type} blood at ${editItem.bankName} is critically low (${editUnits} units). Please consider donating.`);
    setEditItem(null);
  }

  return (
    <PageWrapper>
      <div className="bg-white dark:bg-obsidian-950 min-h-screen">
        {/* Hero */}
        <div className="bg-gradient-to-br from-obsidian-950 to-obsidian-900 py-14 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-72 h-72 bg-blue-600/8 rounded-full blur-[80px]" />
          <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <motion.div variants={stagger} initial="initial" animate="animate">
              <motion.p variants={fadeUp} className="text-xs font-semibold text-blue-400 uppercase tracking-widest mb-3">Search & Filter</motion.p>
              <motion.h1 variants={fadeUp} className="text-4xl font-bold text-white mb-2" style={{ fontFamily: "Syne,sans-serif" }}>Blood Stock Available</motion.h1>
              <motion.p variants={fadeUp} className="text-obsidian-300">Search available blood units across all provinces and districts in Sri Lanka.</motion.p>
            </motion.div>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          {/* Search */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="bg-white dark:bg-obsidian-900 border border-obsidian-100 dark:border-obsidian-800 rounded-2xl p-6 mb-6 shadow-sm">
            <div className="flex items-center gap-2 mb-4">
              <Search className="w-5 h-5 text-crimson-500" />
              <h2 className="font-bold text-obsidian-900 dark:text-white" style={{ fontFamily: "Syne,sans-serif" }}>Blood Stock Search</h2>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-3">
              <select value={province} onChange={e => setProvince(e.target.value)} className="input-base text-sm">
                <option value="">All Provinces</option>
                {provinces.map(p => <option key={p} value={p}>{p}</option>)}
              </select>
              <select value={district} onChange={e => setDistrict(e.target.value)} className="input-base text-sm">
                <option value="">All Districts</option>
                {districts.map(d => <option key={d} value={d}>{d}</option>)}
              </select>
              <select value={blood} onChange={e => setBlood(e.target.value)} className="input-base text-sm">
                <option value="">Blood Group</option>
                {bloodGroups.map(b => <option key={b} value={b}>{b}</option>)}
              </select>
              <select value={component} onChange={e => setComponent(e.target.value)} className="input-base text-sm">
                <option value="">Blood Component</option>
                {components.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            {(province || district || blood || component) && (
              <button onClick={() => { setProvince(""); setDistrict(""); setBlood(""); setComponent(""); }}
                className="flex items-center gap-1.5 text-sm text-obsidian-500 hover:text-obsidian-700 dark:hover:text-obsidian-200">
                <X className="w-3.5 h-3.5" /> Clear filters
              </button>
            )}
          </motion.div>

          {/* Export + header */}
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <h2 className="text-lg font-bold text-obsidian-900 dark:text-white" style={{ fontFamily: "Syne,sans-serif" }}>
              Stock Available <span className="text-obsidian-400 font-normal text-base">({results.length} results)</span>
            </h2>
            <div className="flex items-center gap-2">
              <button onClick={() => exportToCSV(results, "blood-stock")} className="flex items-center gap-1.5 px-3 py-2 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 rounded-lg text-xs font-medium hover:bg-emerald-100 transition-colors">Export CSV</button>
              <button onClick={() => exportToPDF("Blood Stock Report", results)} className="flex items-center gap-1.5 px-3 py-2 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-800 rounded-lg text-xs font-medium hover:bg-red-100 transition-colors">Export PDF</button>
            </div>
          </div>

          <AnimatePresence mode="wait">
            <motion.div key={JSON.stringify(results)} initial="initial" animate="animate" variants={stagger} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {results.map((r) => {
                const pct = Math.round((r.units / r.maxUnits) * 100);
                const TrendIcon = r.status === "high" ? TrendingUp : r.status === "low" ? TrendingDown : Minus;
                const trendColor = r.status === "high" ? "text-emerald-500" : r.status === "low" ? "text-red-500" : "text-amber-500";
                return (
                  <motion.div key={r.id} variants={fadeUp}>
                    <PremiumCard modalContent={
                      <div className="p-6">
                        <div className="flex items-center gap-3 mb-4">
                          <span className="w-12 h-12 rounded-full bg-crimson-100 dark:bg-crimson-950/60 flex items-center justify-center text-crimson-700 dark:text-crimson-400 font-bold font-mono">{r.type}</span>
                          <div>
                            <h3 className="font-bold text-obsidian-900 dark:text-white" style={{ fontFamily: "Syne,sans-serif" }}>{r.bankName}</h3>
                            <p className="text-sm text-obsidian-500">{r.district}, {r.province}</p>
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-3 mb-4">
                          {[["Blood Type", r.type], ["Component", r.component], ["Units Available", `${r.units} units`], ["Max Capacity", `${r.maxUnits} units`], ["Last Updated", new Date(r.updatedAt).toLocaleString()], ["Status", r.status]].map(([k, v]) => (
                            <div key={k as string} className="bg-obsidian-50 dark:bg-obsidian-800 rounded-xl p-3">
                              <p className="text-xs text-obsidian-500 mb-0.5">{k}</p>
                              <p className="text-sm font-semibold text-obsidian-900 dark:text-white capitalize">{v}</p>
                            </div>
                          ))}
                        </div>
                        {isAdmin && (
                          <button onClick={() => { setEditItem(r); setEditUnits(r.units); }} className="w-full flex items-center justify-center gap-2 py-2.5 bg-crimson-600 hover:bg-crimson-700 text-white font-semibold rounded-xl text-sm transition-colors">
                            <Pencil className="w-4 h-4" /> Update Stock
                          </button>
                        )}
                      </div>
                    }>
                      <div className="p-5">
                        <div className="flex items-start justify-between mb-4">
                          <span className="w-10 h-10 rounded-full bg-crimson-100 dark:bg-crimson-950/60 flex items-center justify-center text-crimson-700 dark:text-crimson-400 font-bold text-sm font-mono">{r.type}</span>
                          <div className="flex items-center gap-1.5">
                            <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${statusBadge[r.status as keyof typeof statusBadge]}`}>{r.status}</span>
                            {isAdmin && (
                              <button onClick={e => { e.stopPropagation(); setEditItem(r); setEditUnits(r.units); }} className="p-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 hover:bg-blue-100 transition-colors">
                                <Pencil className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        </div>
                        <h3 className="font-bold text-obsidian-900 dark:text-white mb-0.5 text-sm" style={{ fontFamily: "Syne,sans-serif" }}>{r.bankName}</h3>
                        <p className="text-xs text-obsidian-500 dark:text-obsidian-400 mb-1">{r.district} · {r.component}</p>
                        <p className="text-xs text-obsidian-400 mb-4">Updated {new Date(r.updatedAt).toLocaleString()}</p>
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-2xl font-bold text-obsidian-900 dark:text-white" style={{ fontFamily: "Syne,sans-serif" }}>{r.units}</span>
                          <div className="flex items-center gap-1">
                            <TrendIcon className={`w-4 h-4 ${trendColor}`} />
                            <span className="text-xs text-obsidian-500">/{r.maxUnits}</span>
                          </div>
                        </div>
                        <div className="h-1.5 bg-obsidian-100 dark:bg-obsidian-700 rounded-full overflow-hidden">
                          <motion.div initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.8, delay: 0.2 }} className={`h-full rounded-full ${barColor[r.status as keyof typeof barColor]}`} />
                        </div>
                      </div>
                    </PremiumCard>
                  </motion.div>
                );
              })}
            </motion.div>
          </AnimatePresence>

          {results.length === 0 && (
            <div className="text-center py-16 text-obsidian-400">
              <Droplets className="w-12 h-12 mx-auto mb-4 opacity-30" />
              <p className="font-medium">No blood stock found</p>
              <p className="text-sm">Try adjusting your search filters</p>
            </div>
          )}
        </div>
      </div>

      {/* Admin edit stock modal */}
      <AnimatePresence>
        {editItem && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setEditItem(null)} />
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 20 }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              className="relative bg-white dark:bg-obsidian-900 border border-obsidian-100 dark:border-obsidian-700 rounded-2xl shadow-2xl max-w-sm w-full z-10 p-6"
            >
              <h3 className="text-lg font-bold text-obsidian-900 dark:text-white mb-1" style={{ fontFamily: "Syne,sans-serif" }}>Update Blood Stock</h3>
              <p className="text-sm text-obsidian-500 dark:text-obsidian-400 mb-5">{editItem.type} · {editItem.component} · {editItem.bankName}</p>
              <div className="mb-4">
                <label className="block text-xs font-medium text-obsidian-700 dark:text-obsidian-300 mb-2">Units Available (max {editItem.maxUnits})</label>
                <input
                  type="number"
                  min={0}
                  max={editItem.maxUnits}
                  value={editUnits}
                  onChange={e => setEditUnits(parseInt(e.target.value) || 0)}
                  className="input-base text-2xl font-bold font-mono"
                />
                <div className="mt-3 h-2 bg-obsidian-100 dark:bg-obsidian-700 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${editUnits >= editItem.maxUnits * 0.7 ? "bg-emerald-500" : editUnits >= editItem.maxUnits * 0.35 ? "bg-amber-500" : "bg-red-500"}`}
                    style={{ width: `${Math.round((editUnits / editItem.maxUnits) * 100)}%` }}
                  />
                </div>
                <p className="text-xs text-obsidian-400 mt-1">{Math.round((editUnits / editItem.maxUnits) * 100)}% capacity</p>
              </div>
              {editUnits < editItem.maxUnits * 0.35 && (
                <div className="mb-4 p-3 bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800 rounded-xl text-xs text-red-700 dark:text-red-400">
                  ⚠️ Low stock — all users will be notified when saved.
                </div>
              )}
              <div className="flex gap-3">
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={saveStock}
                  className="flex-1 py-3 bg-crimson-600 hover:bg-crimson-700 text-white font-semibold rounded-xl text-sm transition-colors shadow-glow-red"
                >
                  Save
                </motion.button>
                <button
                  onClick={() => setEditItem(null)}
                  className="px-5 py-3 bg-obsidian-100 dark:bg-obsidian-800 text-obsidian-700 dark:text-obsidian-300 rounded-xl text-sm font-medium hover:bg-obsidian-200 dark:hover:bg-obsidian-700 transition-colors"
                >
                  Cancel
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </PageWrapper>
  );
}