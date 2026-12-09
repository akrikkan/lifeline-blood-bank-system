"use client";
import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Calendar, MapPin, Phone, Users, X, Plus, Pencil, Trash2,
  AlertTriangle, CheckCircle, Eye, Mail, Loader2, Download,
} from "lucide-react";
import PageWrapper from "@/components/PageWrapper";
import PremiumCard from "@/components/PremiumCard";
import { useAuth } from "@/components/AuthContext";
import { useDB, Camp, CampRegistrant } from "@/components/useDB";

const stagger = { animate: { transition: { staggerChildren: 0.07 } } };
const fadeUp  = { initial: { opacity: 0, y: 20 }, animate: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] as const } } };

const provinces = ["Northern Province","Central Province","Eastern Province","Western Province","North Central Province","Uva Province","Sabaragamuwa Province","North-Western Province","Southern Province"];
const districts = ["Colombo","Gampaha","Kalutara","Kandy","Matale","NuwaraEliya","Galle","Hambantota","Matara","Jaffna","Mannar","Ampara","Batticaloa","Trincomalee","Badulla","Monaragala","Kurunegala","Anuradhapura","Polonnaruwa","Puttalam","Mullaitivu","Vavuniya","Ratnapura","Kegalle"];

const EMPTY: Omit<Camp, "id" | "createdAt" | "updatedAt" | "registered"> = {
  name: "", date: "", time: "", address: "", district: "", province: "",
  contact: "", organizer: "", capacity: 100, status: "open",
};

export default function CampSchedulePage() {
  const { isAdmin, user, sendNotificationToAll, sendNotificationToUser } = useAuth();
  const {
    camps, addCamp, updateCamp, deleteCamp, registerForCamp,
    getCampRegistrants, exportToCSV, exportToPDF, reload,
  } = useDB();

  const [province, setProvince] = useState("");
  const [district, setDistrict] = useState("");
  const [date,     setDate]     = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editId,   setEditId]   = useState<string | null>(null);
  const [formData, setFormData] = useState<Omit<Camp, "id" | "createdAt" | "updatedAt" | "registered">>(EMPTY);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  // ── Registrants modal state ────────────────────────────────────────────────
  const [regCamp,       setRegCamp]       = useState<Camp | null>(null);
  const [registrants,   setRegistrants]   = useState<CampRegistrant[]>([]);
  const [regLoading,    setRegLoading]    = useState(false);
  const [regError,      setRegError]      = useState<string | null>(null);

  const [userRegistered, setUserRegistered] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    return JSON.parse(localStorage.getItem("ll_camp_reg_" + (user?.id || "")) || "[]");
  });

  useEffect(() => {
    if (typeof window === "undefined") return;
    const cached = localStorage.getItem("ll_camps");
    if (cached) {
      const parsed = JSON.parse(cached) as Camp[];
      const today  = new Date().toISOString().split("T")[0];
      const allPast = parsed.every(c => c.date < today);
      if (allPast) { localStorage.removeItem("ll_camps"); reload(); }
    }
  }, [reload]);

  const results = camps.filter(c => {
    if (province && c.province !== province) return false;
    if (district && c.district !== district) return false;
    if (date     && c.date     !== date)     return false;
    return true;
  });

  function openAdd()     { setFormData(EMPTY); setEditId(null); setShowForm(true); }
  function openEdit(c: Camp) {
    setFormData({ name: c.name, date: c.date, time: c.time, address: c.address, district: c.district, province: c.province, contact: c.contact, organizer: c.organizer, capacity: c.capacity, status: c.status });
    setEditId(c.id); setShowForm(true);
  }

  // ── Open registrants modal ─────────────────────────────────────────────────
  async function openRegistrants(c: Camp) {
    setRegCamp(c);
    setRegistrants([]);
    setRegError(null);
    setRegLoading(true);
    try {
      const data = await getCampRegistrants(c.id);
      setRegistrants(data);
    } catch (e: unknown) {
      setRegError(e instanceof Error ? e.message : "Failed to load registrants");
    } finally {
      setRegLoading(false);
    }
  }

  function saveCamp() {
    if (!formData.name || !formData.date || !formData.district || !formData.province) return;
    if (editId) {
      updateCamp(editId, formData);
      sendNotificationToAll("Camp Updated", `${formData.name} on ${formData.date} in ${formData.district} has been updated.`);
    } else {
      addCamp(formData);
      sendNotificationToAll("New Donation Camp Added", `A new blood donation camp "${formData.name}" is scheduled on ${formData.date} in ${formData.district}. Register now!`);
    }
    setShowForm(false); setEditId(null);
  }

  function handleDelete() {
    if (!deleteId) return;
    const c = camps.find(x => x.id === deleteId);
    deleteCamp(deleteId);
    if (c) sendNotificationToAll("Camp Cancelled", `The blood donation camp "${c.name}" on ${c.date} has been cancelled.`);
    setDeleteId(null);
  }

  function handleRegister(camp: Camp) {
    if (!user || userRegistered.includes(camp.id) || camp.status === "full") return;
    registerForCamp(camp.id);
    const updated = [...userRegistered, camp.id];
    setUserRegistered(updated);
    localStorage.setItem("ll_camp_reg_" + user.id, JSON.stringify(updated));
    sendNotificationToUser(user.id, "Camp Registration Confirmed ✓", `You are registered for "${camp.name}" on ${camp.date} at ${camp.address}. Contact: ${camp.contact}`);
  }

  const inputCls = "w-full px-3 py-2 rounded-xl border border-obsidian-200 dark:border-obsidian-700 bg-white dark:bg-obsidian-900 text-obsidian-900 dark:text-obsidian-100 text-sm focus:outline-none focus:ring-2 focus:ring-crimson-500 transition-all";

  return (
    <PageWrapper>
      <div className="bg-white dark:bg-obsidian-950 min-h-screen">

        {/* Hero */}
        <div className="bg-gradient-to-br from-obsidian-950 to-obsidian-900 py-14 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-72 h-72 bg-amber-600/8 rounded-full blur-[80px]" />
          <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <motion.div variants={stagger} initial="initial" animate="animate">
              <motion.p variants={fadeUp} className="text-xs font-semibold text-amber-400 uppercase tracking-widest mb-3">Events</motion.p>
              <motion.h1 variants={fadeUp} className="text-4xl font-bold text-white mb-2" style={{ fontFamily: "Syne,sans-serif" }}>Camp Schedule</motion.h1>
              <motion.p variants={fadeUp} className="text-obsidian-300">Upcoming blood donation camps across Sri Lanka. Filter by location and date.</motion.p>
            </motion.div>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">

          {/* Filter */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="bg-white dark:bg-obsidian-900 border border-obsidian-100 dark:border-obsidian-800 rounded-2xl p-6 mb-6 shadow-sm">
            <h2 className="font-bold text-obsidian-900 dark:text-white mb-4" style={{ fontFamily: "Syne,sans-serif" }}>Filter Camps</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <select value={province} onChange={e => setProvince(e.target.value)} className="input-base text-sm">
                <option value="">All Provinces</option>{provinces.map(p => <option key={p}>{p}</option>)}
              </select>
              <select value={district} onChange={e => setDistrict(e.target.value)} className="input-base text-sm">
                <option value="">All Districts</option>{districts.map(d => <option key={d}>{d}</option>)}
              </select>
              <input type="date" value={date} onChange={e => setDate(e.target.value)} className="input-base text-sm col-span-2 md:col-span-1" />
              <button onClick={() => { setProvince(""); setDistrict(""); setDate(""); }}
                className="flex items-center justify-center gap-1.5 px-4 py-2.5 bg-obsidian-100 dark:bg-obsidian-700 text-obsidian-600 dark:text-obsidian-300 rounded-xl text-sm hover:bg-obsidian-200 dark:hover:bg-obsidian-600 transition-colors">
                <X className="w-4 h-4" /> Clear
              </button>
            </div>
          </motion.div>

          {/* Header + Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <h2 className="text-lg font-bold text-obsidian-900 dark:text-white" style={{ fontFamily: "Syne,sans-serif" }}>
              Upcoming Camps <span className="text-obsidian-400 font-normal">({results.length})</span>
            </h2>
            <div className="flex items-center gap-2 flex-wrap">
              <button onClick={() => exportToCSV(results, "camp-schedule")} className="flex items-center gap-1.5 px-3 py-2 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 rounded-lg text-xs font-medium hover:bg-emerald-100 transition-colors">Export CSV</button>
              <button onClick={() => exportToPDF("Camp Schedule", results)} className="flex items-center gap-1.5 px-3 py-2 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-800 rounded-lg text-xs font-medium hover:bg-red-100 transition-colors">Export PDF</button>
              {isAdmin && (
                <motion.button whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }} onClick={openAdd}
                  className="flex items-center gap-1.5 px-4 py-2 bg-crimson-600 hover:bg-crimson-700 text-white rounded-xl text-sm font-semibold shadow-glow-red transition-all">
                  <Plus className="w-4 h-4" /> Add Camp
                </motion.button>
              )}
            </div>
          </div>

          {/* Camp Grid */}
          <AnimatePresence mode="wait">
            <motion.div key={JSON.stringify(results)} initial="initial" animate="animate" variants={stagger}
              className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {results.map((c) => {
                const pct   = Math.round((c.registered / c.capacity) * 100);
                const isReg = userRegistered.includes(c.id);
                const isFull = c.status === "full" || c.registered >= c.capacity;
                return (
                  <motion.div key={c.id} variants={fadeUp}>
                    <PremiumCard modalContent={
                      <div className="p-6">
                        <h3 className="text-xl font-bold text-obsidian-900 dark:text-white mb-2" style={{ fontFamily: "Syne,sans-serif" }}>{c.name}</h3>
                        <div className="space-y-3 mb-6">
                          {([[Calendar, `${c.date} · ${c.time}`], [MapPin, c.address], [Phone, c.contact], [Users, `${c.registered}/${c.capacity} registered`]] as const).map(([Icon, val], i) => (
                            <div key={i} className="flex items-start gap-3"><Icon className="w-4 h-4 text-crimson-500 flex-shrink-0 mt-0.5" /><span className="text-sm text-obsidian-700 dark:text-obsidian-300">{val as string}</span></div>
                          ))}
                          <div className="flex items-start gap-3"><Users className="w-4 h-4 text-crimson-500 flex-shrink-0 mt-0.5" /><span className="text-sm text-obsidian-700 dark:text-obsidian-300">Organized by {c.organizer}</span></div>
                        </div>
                        {!isAdmin && (
                          <motion.button whileHover={!isFull && !isReg ? { scale: 1.02 } : {}} whileTap={!isFull && !isReg ? { scale: 0.98 } : {}} onClick={() => handleRegister(c)}
                            className={`w-full py-3 rounded-xl font-semibold text-sm transition-all ${isReg ? "bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-700 cursor-default" : isFull ? "bg-obsidian-100 dark:bg-obsidian-800 text-obsidian-400 cursor-not-allowed" : "bg-crimson-600 hover:bg-crimson-700 text-white shadow-glow-red"}`}>
                            {isReg ? <span className="flex items-center justify-center gap-2"><CheckCircle className="w-4 h-4" /> Registered</span> : isFull ? "Camp Full" : "Register Now"}
                          </motion.button>
                        )}
                      </div>
                    }>
                      <div className="p-5">
                        <div className="flex items-start justify-between mb-3">
                          <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-950/60 flex items-center justify-center">
                            <Calendar className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${isFull ? "bg-red-100 dark:bg-red-950/40 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-800" : "bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800"}`}>
                              {isFull ? "Full" : "Open"}
                            </span>
                            {isAdmin && (
                              <div className="flex items-center gap-1" onClick={e => e.stopPropagation()}>
                                {/* View registrants */}
                                <button onClick={() => openRegistrants(c)}
                                  className="p-1.5 rounded-lg bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400 hover:bg-purple-100 transition-colors"
                                  title="View registrants">
                                  <Eye className="w-3 h-3" />
                                </button>
                                <button onClick={() => openEdit(c)} className="p-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 hover:bg-blue-100 transition-colors"><Pencil className="w-3 h-3" /></button>
                                <button onClick={() => setDeleteId(c.id)} className="p-1.5 rounded-lg bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 hover:bg-red-100 transition-colors"><Trash2 className="w-3 h-3" /></button>
                              </div>
                            )}
                          </div>
                        </div>
                        <h3 className="font-bold text-obsidian-900 dark:text-white mb-1 text-sm leading-tight" style={{ fontFamily: "Syne,sans-serif" }}>{c.name}</h3>
                        <p className="text-xs text-obsidian-400 mb-1 flex items-center gap-1"><Calendar className="w-3 h-3" />{c.date}</p>
                        <p className="text-xs text-obsidian-400 mb-3 flex items-center gap-1"><MapPin className="w-3 h-3" />{c.district}</p>
                        <div className="mb-2">
                          <div className="flex justify-between text-xs text-obsidian-500 mb-1"><span>{c.registered} registered</span><span>{c.capacity} capacity</span></div>
                          <div className="h-1.5 bg-obsidian-100 dark:bg-obsidian-700 rounded-full overflow-hidden">
                            <motion.div initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.8, delay: 0.2 }} className={`h-full rounded-full ${pct >= 90 ? "bg-red-500" : pct >= 60 ? "bg-amber-500" : "bg-emerald-500"}`} />
                          </div>
                        </div>
                        {!isAdmin && (
                          <motion.button whileHover={!isFull && !isReg ? { scale: 1.02 } : {}} whileTap={!isFull && !isReg ? { scale: 0.98 } : {}}
                            onClick={e => { e.stopPropagation(); handleRegister(c); }}
                            className={`mt-3 w-full py-2 rounded-xl text-xs font-semibold transition-all ${isReg ? "bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 cursor-default" : isFull ? "bg-obsidian-100 dark:bg-obsidian-800 text-obsidian-400 cursor-not-allowed" : "bg-crimson-600 hover:bg-crimson-700 text-white shadow-glow-red"}`}>
                            {isReg ? "✓ Registered" : isFull ? "Full" : "Register"}
                          </motion.button>
                        )}
                      </div>
                    </PremiumCard>
                  </motion.div>
                );
              })}
            </motion.div>
          </AnimatePresence>

          {results.length === 0 && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center py-16 text-obsidian-400">
              <Calendar className="w-12 h-12 mx-auto mb-4 opacity-30" />
              <p className="font-medium">No camps found</p>
              <p className="text-sm">Try adjusting your filters</p>
            </motion.div>
          )}
        </div>
      </div>

      {/* ── Registrants Modal (admin only) ──────────────────────────────────── */}
      <AnimatePresence>
        {regCamp && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setRegCamp(null)} />
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 20 }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              className="relative bg-white dark:bg-obsidian-900 border border-obsidian-100 dark:border-obsidian-700 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[88vh] overflow-hidden flex flex-col z-10">

              {/* Header */}
              <div className="flex items-start justify-between p-6 border-b border-obsidian-100 dark:border-obsidian-800 flex-shrink-0">
                <div>
                  <p className="text-xs font-semibold text-purple-500 uppercase tracking-widest mb-1">Registered Users</p>
                  <h3 className="text-lg font-bold text-obsidian-900 dark:text-white" style={{ fontFamily: "Syne,sans-serif" }}>{regCamp.name}</h3>
                  <p className="text-xs text-obsidian-400 mt-0.5">{regCamp.date} · {regCamp.district}</p>
                </div>
                <div className="flex items-center gap-2">
                  {registrants.length > 0 && (
                    <button
                      onClick={() => exportToCSV(registrants, `registrants-${regCamp.name.replace(/\s+/g, "-")}`)}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 rounded-lg text-xs font-medium hover:bg-emerald-100 transition-colors">
                      <Download className="w-3.5 h-3.5" /> Export CSV
                    </button>
                  )}
                  <button onClick={() => setRegCamp(null)}
                    className="p-2 rounded-xl bg-obsidian-100 dark:bg-obsidian-800 text-obsidian-500 hover:bg-obsidian-200 dark:hover:bg-obsidian-700 transition-colors">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Summary bar */}
              <div className="px-6 py-3 bg-obsidian-50 dark:bg-obsidian-800/50 border-b border-obsidian-100 dark:border-obsidian-800 flex items-center gap-6 flex-shrink-0">
                <div className="flex items-center gap-2 text-sm">
                  <Users className="w-4 h-4 text-purple-500" />
                  <span className="font-semibold text-obsidian-900 dark:text-white">{regCamp.registered}</span>
                  <span className="text-obsidian-400">/ {regCamp.capacity} registered</span>
                </div>
                <div className="flex-1 h-1.5 bg-obsidian-200 dark:bg-obsidian-700 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      (regCamp.registered / regCamp.capacity) >= 0.9 ? "bg-red-500" :
                      (regCamp.registered / regCamp.capacity) >= 0.6 ? "bg-amber-500" : "bg-emerald-500"
                    }`}
                    style={{ width: `${Math.min(100, Math.round((regCamp.registered / regCamp.capacity) * 100))}%` }}
                  />
                </div>
              </div>

              {/* Body */}
              <div className="flex-1 overflow-y-auto p-6">
                {regLoading && (
                  <div className="flex flex-col items-center justify-center py-16 gap-3 text-obsidian-400">
                    <Loader2 className="w-8 h-8 animate-spin text-purple-500" />
                    <p className="text-sm">Loading registrants…</p>
                  </div>
                )}

                {regError && !regLoading && (
                  <div className="flex flex-col items-center justify-center py-16 gap-3 text-red-500">
                    <AlertTriangle className="w-8 h-8" />
                    <p className="text-sm font-medium">{regError}</p>
                    <button onClick={() => openRegistrants(regCamp)}
                      className="px-4 py-2 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 rounded-xl text-xs font-medium hover:bg-red-100 transition-colors">
                      Retry
                    </button>
                  </div>
                )}

                {!regLoading && !regError && registrants.length === 0 && (
                  <div className="flex flex-col items-center justify-center py-16 gap-3 text-obsidian-400">
                    <Users className="w-10 h-10 opacity-30" />
                    <p className="font-medium">No registrations yet</p>
                    <p className="text-xs">Users who register will appear here.</p>
                  </div>
                )}

                {!regLoading && !regError && registrants.length > 0 && (
                  <div className="space-y-3">
                    {registrants.map((r, i) => (
                      <motion.div
                        key={r.id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.04 }}
                        className="flex items-center gap-4 p-4 bg-obsidian-50 dark:bg-obsidian-800/60 border border-obsidian-100 dark:border-obsidian-700 rounded-xl">

                        {/* Avatar */}
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500 to-crimson-500 flex items-center justify-center flex-shrink-0 text-white font-bold text-sm">
                          {r.userName?.charAt(0)?.toUpperCase() ?? "?"}
                        </div>

                        {/* Info */}
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-obsidian-900 dark:text-white text-sm truncate">{r.userName}</p>
                          <div className="flex items-center gap-3 mt-0.5 flex-wrap">
                            <span className="flex items-center gap-1 text-xs text-obsidian-400">
                              <Mail className="w-3 h-3" />{r.userEmail}
                            </span>
                            {r.userPhone && (
                              <span className="flex items-center gap-1 text-xs text-obsidian-400">
                                <Phone className="w-3 h-3" />{r.userPhone}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Blood type badge + date */}
                        <div className="flex flex-col items-end gap-1 flex-shrink-0">
                          {r.bloodType && (
                            <span className="px-2 py-0.5 bg-crimson-100 dark:bg-crimson-950/40 text-crimson-700 dark:text-crimson-400 border border-crimson-200 dark:border-crimson-800 rounded-full text-xs font-bold">
                              {r.bloodType}
                            </span>
                          )}
                          <span className="text-xs text-obsidian-400">
                            {new Date(r.registeredAt).toLocaleDateString()}
                          </span>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Add / Edit Modal ─────────────────────────────────────────────────── */}
      <AnimatePresence>
        {showForm && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowForm(false)} />
            <motion.div initial={{ opacity: 0, scale: 0.92, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.92, y: 20 }} transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              className="relative bg-white dark:bg-obsidian-900 border border-obsidian-100 dark:border-obsidian-700 rounded-2xl shadow-2xl max-w-lg w-full max-h-[88vh] overflow-y-auto z-10 p-6">
              <h3 className="text-xl font-bold text-obsidian-900 dark:text-white mb-5" style={{ fontFamily: "Syne,sans-serif" }}>{editId ? "Edit Camp" : "Add New Camp"}</h3>
              <div className="space-y-3">
                <div><label className="block text-xs font-medium text-obsidian-600 dark:text-obsidian-400 mb-1">Camp Name *</label><input className={inputCls} value={formData.name} onChange={e => setFormData(f => ({ ...f, name: e.target.value }))} placeholder="Name of the camp" /></div>
                <div className="grid grid-cols-2 gap-3">
                  <div><label className="block text-xs font-medium text-obsidian-600 dark:text-obsidian-400 mb-1">Date *</label><input type="date" className={inputCls} value={formData.date} onChange={e => setFormData(f => ({ ...f, date: e.target.value }))} /></div>
                  <div><label className="block text-xs font-medium text-obsidian-600 dark:text-obsidian-400 mb-1">Time</label><input className={inputCls} value={formData.time} onChange={e => setFormData(f => ({ ...f, time: e.target.value }))} placeholder="8:00 AM – 4:00 PM" /></div>
                </div>
                <div><label className="block text-xs font-medium text-obsidian-600 dark:text-obsidian-400 mb-1">Address *</label><input className={inputCls} value={formData.address} onChange={e => setFormData(f => ({ ...f, address: e.target.value }))} placeholder="Full address" /></div>
                <div className="grid grid-cols-2 gap-3">
                  <div><label className="block text-xs font-medium text-obsidian-600 dark:text-obsidian-400 mb-1">Province *</label>
                    <select className={inputCls} value={formData.province} onChange={e => setFormData(f => ({ ...f, province: e.target.value }))}>
                      <option value="">Select province</option>{provinces.map(p => <option key={p}>{p}</option>)}
                    </select>
                  </div>
                  <div><label className="block text-xs font-medium text-obsidian-600 dark:text-obsidian-400 mb-1">District *</label>
                    <select className={inputCls} value={formData.district} onChange={e => setFormData(f => ({ ...f, district: e.target.value }))}>
                      <option value="">Select district</option>{districts.map(d => <option key={d}>{d}</option>)}
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div><label className="block text-xs font-medium text-obsidian-600 dark:text-obsidian-400 mb-1">Organizer</label><input className={inputCls} value={formData.organizer} onChange={e => setFormData(f => ({ ...f, organizer: e.target.value }))} placeholder="Organizer name" /></div>
                  <div><label className="block text-xs font-medium text-obsidian-600 dark:text-obsidian-document mb-1">Contact</label><input className={inputCls} value={formData.contact} onChange={e => setFormData(f => ({ ...f, contact: e.target.value }))} placeholder="Phone number" /></div>
                  <div><label className="block text-xs font-medium text-obsidian-600 dark:text-obsidian-400 mb-1">Capacity</label><input type="number" className={inputCls} value={formData.capacity} onChange={e => setFormData(f => ({ ...f, capacity: parseInt(e.target.value) || 100 }))} min={10} max={1000} /></div>
                  <div><label className="block text-xs font-medium text-obsidian-600 dark:text-obsidian-400 mb-1">Status</label>
                    <select className={inputCls} value={formData.status} onChange={e => setFormData(f => ({ ...f, status: e.target.value as "open" | "full" | "cancelled" }))}>
                      <option value="open">Open</option><option value="full">Full</option><option value="cancelled">Cancelled</option>
                    </select>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-3 mt-5">
                <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} onClick={saveCamp} className="flex-1 py-3 bg-crimson-600 hover:bg-crimson-700 text-white font-semibold rounded-xl text-sm transition-colors shadow-glow-red">
                  {editId ? "Update Camp" : "Add Camp"}
                </motion.button>
                <button onClick={() => setShowForm(false)} className="px-5 py-3 bg-obsidian-100 dark:bg-obsidian-800 text-obsidian-700 dark:text-obsidian-300 rounded-xl text-sm font-medium hover:bg-obsidian-200 dark:hover:bg-obsidian-700 transition-colors">Cancel</button>
              </div>
              <p className="text-xs text-obsidian-400 mt-3 text-center">All registered users will receive an email notification.</p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Delete Confirm ───────────────────────────────────────────────────── */}
      <AnimatePresence>
        {deleteId && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setDeleteId(null)} />
            <motion.div initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.92 }}
              className="relative bg-white dark:bg-obsidian-900 rounded-2xl p-6 max-w-sm w-full z-10 shadow-2xl text-center border border-obsidian-100 dark:border-obsidian-700">
              <div className="w-14 h-14 rounded-2xl bg-red-100 dark:bg-red-950/40 flex items-center justify-center mx-auto mb-4"><AlertTriangle className="w-7 h-7 text-red-600 dark:text-red-400" /></div>
              <h3 className="text-lg font-bold text-obsidian-900 dark:text-white mb-2" style={{ fontFamily: "Syne,sans-serif" }}>Cancel this camp?</h3>
              <p className="text-sm text-obsidian-500 dark:text-obsidian-400 mb-6">All users will be notified of the cancellation.</p>
              <div className="flex gap-3">
                <button onClick={handleDelete} className="flex-1 py-2.5 bg-red-600 hover:bg-red-700 text-white font-semibold rounded-xl text-sm transition-colors">Delete</button>
                <button onClick={() => setDeleteId(null)} className="flex-1 py-2.5 bg-obsidian-100 dark:bg-obsidian-800 text-obsidian-700 dark:text-obsidian-300 rounded-xl text-sm font-medium hover:bg-obsidian-200 transition-colors">Cancel</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </PageWrapper>
  );
}