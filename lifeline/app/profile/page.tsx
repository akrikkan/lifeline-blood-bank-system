"use client";
import { useState } from "react";
import { motion } from "framer-motion";
import { User, Mail, Calendar, MapPin, Droplets, Shield, Bell, CheckCircle, Edit2, Save, X } from "lucide-react";
import PageWrapper from "@/components/PageWrapper";
import { useAuth } from "@/components/AuthContext";
import { useDB } from "@/components/useDB";

const districts = ["Colombo","Gampaha","Kalutara","Kandy","Matale","NuwaraEliya","Galle","Hambantota","Matara","Jaffna","Mannar","Ampara","Batticaloa","Trincomalee","Badulla","Monaragala","Kurunegala","Anuradhapura","Polonnaruwa","Puttalam","Mullaitivu","Vavuniya","Ratnapura","Kegalle"];
const bloodTypes = ["A+","A-","B+","B-","O+","O-","AB+","AB-"];

const stagger = { animate: { transition: { staggerChildren: 0.08 } } };
const fadeUp = { initial: { opacity: 0, y: 20 }, animate: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] as const } } };

export default function ProfilePage() {
  const { user, isAdmin, notifications, markNotificationRead, unreadNotifs } = useAuth();
  const { camps } = useDB();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ fullName: user?.fullName || "", address: user?.address || "", district: user?.district || "", bloodType: user?.bloodType || "" });
  const [saved, setSaved] = useState(false);

  const myRegistered: string[] = typeof window !== "undefined"
    ? JSON.parse(localStorage.getItem("ll_camp_reg_" + (user?.id || "")) || "[]")
    : [];
  const myCamps = camps.filter(c => myRegistered.includes(c.id));

  function saveProfile() {
    if (!user) return;
    const allUsers = JSON.parse(localStorage.getItem("ll_users") || "[]");
    const updated = allUsers.map((u: any) => u.id === user.id ? { ...u, ...form, avatar: form.fullName.split(" ").slice(0, 2).map((n: string) => n[0]).join("").toUpperCase() } : u);
    localStorage.setItem("ll_users", JSON.stringify(updated));
    localStorage.setItem("ll_session", JSON.stringify({ ...user, ...form }));
    setEditing(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  }

  if (!user) return null;

  const inputCls = "w-full px-4 py-2.5 rounded-xl border border-obsidian-200 dark:border-obsidian-700 bg-white dark:bg-obsidian-900 text-obsidian-900 dark:text-obsidian-100 text-sm focus:outline-none focus:ring-2 focus:ring-crimson-500 transition-all";

  return (
    <PageWrapper>
      <div className="bg-obsidian-50 dark:bg-obsidian-950 min-h-screen py-10">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div variants={stagger} initial="initial" animate="animate" className="space-y-6">

            {/* Profile Card */}
            <motion.div variants={fadeUp} className="bg-white dark:bg-obsidian-900 border border-obsidian-100 dark:border-obsidian-800 rounded-2xl p-8 shadow-sm">
              <div className="flex items-start justify-between mb-6 flex-wrap gap-4">
                <div className="flex items-center gap-4">
                  <div className={`w-16 h-16 rounded-2xl bg-gradient-to-br ${isAdmin ? "from-amber-500 to-amber-700" : "from-crimson-500 to-crimson-700"} flex items-center justify-center shadow-glow-red text-white text-xl font-bold`} style={{ fontFamily: "Syne,sans-serif" }}>
                    {user.avatar}
                  </div>
                  <div>
                    <h1 className="text-2xl font-bold text-obsidian-900 dark:text-white" style={{ fontFamily: "Syne,sans-serif" }}>{user.fullName}</h1>
                    <p className="text-obsidian-500 dark:text-obsidian-400 text-sm">{user.email}</p>
                    <div className="flex items-center gap-2 mt-1.5">
                      <span className={`inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full font-semibold ${isAdmin ? "bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400" : "bg-crimson-100 dark:bg-crimson-950/60 text-crimson-700 dark:text-crimson-400"}`}>
                        {isAdmin ? <Shield className="w-3 h-3" /> : <User className="w-3 h-3" />}
                        {isAdmin ? "Administrator" : "Donor"}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full font-semibold bg-obsidian-100 dark:bg-obsidian-800 text-obsidian-600 dark:text-obsidian-300 font-mono">
                        <Droplets className="w-3 h-3 text-crimson-500" /> {user.bloodType}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {saved && (
                    <motion.div initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} className="flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-3 py-1.5 rounded-lg">
                      <CheckCircle className="w-3.5 h-3.5" /> Saved!
                    </motion.div>
                  )}
                  <button onClick={() => { setEditing(!editing); setForm({ fullName: user.fullName, address: user.address, district: user.district, bloodType: user.bloodType }); }}
                    className="flex items-center gap-1.5 px-4 py-2 bg-obsidian-100 dark:bg-obsidian-800 text-obsidian-700 dark:text-obsidian-300 rounded-xl text-sm font-medium hover:bg-obsidian-200 dark:hover:bg-obsidian-700 transition-colors">
                    {editing ? <><X className="w-4 h-4" /> Cancel</> : <><Edit2 className="w-4 h-4" /> Edit Profile</>}
                  </button>
                </div>
              </div>

              {editing ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="col-span-2">
                      <label className="block text-xs font-medium text-obsidian-600 dark:text-obsidian-400 mb-1.5">Full Name</label>
                      <input className={inputCls} value={form.fullName} onChange={e => setForm(f => ({ ...f, fullName: e.target.value }))} />
                    </div>
                    <div className="col-span-2">
                      <label className="block text-xs font-medium text-obsidian-600 dark:text-obsidian-400 mb-1.5">Address</label>
                      <input className={inputCls} value={form.address} onChange={e => setForm(f => ({ ...f, address: e.target.value }))} />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-obsidian-600 dark:text-obsidian-400 mb-1.5">District</label>
                      <select className={inputCls} value={form.district} onChange={e => setForm(f => ({ ...f, district: e.target.value }))}>
                        {districts.map(d => <option key={d}>{d}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-obsidian-600 dark:text-obsidian-400 mb-1.5">Blood Type</label>
                      <select className={inputCls} value={form.bloodType} onChange={e => setForm(f => ({ ...f, bloodType: e.target.value }))}>
                        {bloodTypes.map(t => <option key={t}>{t}</option>)}
                      </select>
                    </div>
                  </div>
                  <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} onClick={saveProfile}
                    className="flex items-center gap-2 px-6 py-2.5 bg-crimson-600 hover:bg-crimson-700 text-white font-semibold rounded-xl text-sm transition-colors shadow-glow-red">
                    <Save className="w-4 h-4" /> Save Changes
                  </motion.button>
                </div>
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {[
                    { icon: Mail, label: "Email", val: user.email },
                    { icon: Calendar, label: "Date of Birth", val: user.dob },
                    { icon: MapPin, label: "Address", val: user.address },
                    { icon: MapPin, label: "District", val: user.district },
                  ].map(({ icon: Icon, label, val }) => (
                    <div key={label} className="bg-obsidian-50 dark:bg-obsidian-800 rounded-xl p-4">
                      <div className="flex items-center gap-1.5 mb-1.5 text-obsidian-400">
                        <Icon className="w-3.5 h-3.5" />
                        <span className="text-[10px] font-medium uppercase tracking-wider">{label}</span>
                      </div>
                      <p className="text-sm font-medium text-obsidian-800 dark:text-obsidian-200 truncate">{val || "—"}</p>
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-4 pt-4 border-t border-obsidian-100 dark:border-obsidian-700">
                <p className="text-xs text-obsidian-400">Member since {new Date(user.createdAt).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}</p>
              </div>
            </motion.div>

            <div className="grid md:grid-cols-2 gap-6">
              {/* Notifications */}
              <motion.div variants={fadeUp} className="bg-white dark:bg-obsidian-900 border border-obsidian-100 dark:border-obsidian-800 rounded-2xl p-6 shadow-sm">
                <div className="flex items-center justify-between mb-5">
                  <div className="flex items-center gap-2">
                    <Bell className="w-5 h-5 text-crimson-500" />
                    <h2 className="font-bold text-obsidian-900 dark:text-white" style={{ fontFamily: "Syne,sans-serif" }}>Notifications</h2>
                  </div>
                  {unreadNotifs > 0 && (
                    <span className="text-xs bg-crimson-600 text-white px-2 py-0.5 rounded-full font-semibold">{unreadNotifs} new</span>
                  )}
                </div>
                <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
                  {notifications.length === 0 ? (
                    <div className="text-center py-8 text-obsidian-400">
                      <Bell className="w-8 h-8 mx-auto mb-2 opacity-30" />
                      <p className="text-sm">No notifications yet</p>
                    </div>
                  ) : (
                    notifications.slice().reverse().map(n => (
                      <motion.div key={n.id} whileHover={{ scale: 1.01 }} onClick={() => markNotificationRead(n.id)}
                        className={`p-3.5 rounded-xl border cursor-pointer transition-all ${!n.read ? "bg-crimson-50/60 dark:bg-crimson-950/20 border-crimson-100 dark:border-crimson-900" : "bg-obsidian-50 dark:bg-obsidian-800/60 border-obsidian-100 dark:border-obsidian-700"}`}>
                        <div className="flex items-start gap-2">
                          <div className={`w-2 h-2 rounded-full mt-1.5 flex-shrink-0 ${!n.read ? "bg-crimson-500" : "bg-obsidian-300 dark:bg-obsidian-600"}`} />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-semibold text-obsidian-900 dark:text-white leading-tight">{n.subject}</p>
                            <p className="text-xs text-obsidian-500 dark:text-obsidian-400 mt-0.5 leading-relaxed">{n.message}</p>
                            <p className="text-[10px] text-obsidian-300 dark:text-obsidian-600 mt-1">{new Date(n.createdAt).toLocaleString()}</p>
                          </div>
                        </div>
                      </motion.div>
                    ))
                  )}
                </div>
              </motion.div>

              {/* Registered camps */}
              <motion.div variants={fadeUp} className="bg-white dark:bg-obsidian-900 border border-obsidian-100 dark:border-obsidian-800 rounded-2xl p-6 shadow-sm">
                <div className="flex items-center gap-2 mb-5">
                  <Calendar className="w-5 h-5 text-amber-500" />
                  <h2 className="font-bold text-obsidian-900 dark:text-white" style={{ fontFamily: "Syne,sans-serif" }}>My Camps</h2>
                  <span className="text-xs text-obsidian-400">({myCamps.length})</span>
                </div>
                <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
                  {myCamps.length === 0 ? (
                    <div className="text-center py-8 text-obsidian-400">
                      <Calendar className="w-8 h-8 mx-auto mb-2 opacity-30" />
                      <p className="text-sm">No camps registered yet</p>
                      <a href="/camp-schedule" className="text-xs text-crimson-600 dark:text-crimson-400 hover:underline mt-1 block">Browse camps →</a>
                    </div>
                  ) : (
                    myCamps.map(c => (
                      <div key={c.id} className="p-3.5 rounded-xl bg-obsidian-50 dark:bg-obsidian-800 border border-obsidian-100 dark:border-obsidian-700">
                        <div className="flex items-start justify-between mb-1">
                          <p className="text-sm font-semibold text-obsidian-900 dark:text-white leading-tight">{c.name}</p>
                          <span className="text-[10px] bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 px-2 py-0.5 rounded-full font-medium ml-2 flex-shrink-0">✓ Registered</span>
                        </div>
                        <p className="text-xs text-obsidian-500 dark:text-obsidian-400">{c.date} · {c.district}</p>
                        <p className="text-xs text-obsidian-400 dark:text-obsidian-500">{c.address}</p>
                      </div>
                    ))
                  )}
                </div>
              </motion.div>
            </div>

          </motion.div>
        </div>
      </div>
    </PageWrapper>
  );
}
