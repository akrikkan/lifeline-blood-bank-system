"use client";
import { useState } from "react";
import { motion } from "framer-motion";
import Link from "next/link";
import { Droplets, MapPin, Calendar, Users, Activity, AlertCircle, CheckCircle, ArrowRight, Bell, Shield, TrendingUp, Trash2 } from "lucide-react";
import PageWrapper from "@/components/PageWrapper";
import PremiumCard from "@/components/PremiumCard";
import { useAuth } from "@/components/AuthContext";
import { useDB } from "@/components/useDB";

const stagger = { animate: { transition: { staggerChildren: 0.08 } } };
const fadeUp = { initial: { opacity: 0, y: 24 }, animate: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] } } };
const barColor = { high: "bg-emerald-500", medium: "bg-amber-500", low: "bg-red-500" };

export default function HospitalPanel() {
  const { user, isAdmin, users, messages, notifications, markMessageRead, markNotificationRead } = useAuth();
  const { banks, camps, stock, feedbacks, exportToCSV, exportToPDF } = useDB();
  const [activeTab, setActiveTab] = useState<"overview" | "inventory" | "alerts" | "users" | "messages">("overview");

  const lowStock = stock.filter(s => s.status === "low");
  const unreadMsg = messages.filter(m => !m.read).length;
  const totalUsers = users.filter(u => u.role === "user").length;

  const features = [
    { href: "/blood-stock", icon: Droplets, title: "Blood Available Search", desc: "Search and filter available blood units by type, province, and component.", color: "crimson" },
    { href: "/blood-banks", icon: MapPin, title: "Blood Bank Directory", desc: "View all partner blood banks with real-time capacity status.", color: "emerald" },
    { href: "/camp-schedule", icon: Calendar, title: "Donation Campaigns", desc: "Schedule and manage blood donation drives and camps.", color: "amber" },
    { href: "/feedback", icon: Users, title: "Feedback & Reviews", desc: "View community feedback and user reviews.", color: "blue" },
  ];

  return (
    <PageWrapper>
      <div className="bg-white dark:bg-obsidian-950 min-h-screen">
        {/* Header */}
        <div className="bg-gradient-to-br from-obsidian-950 to-obsidian-900 py-14 relative overflow-hidden">
          <div className="absolute inset-0 pointer-events-none"><div className="absolute top-0 right-0 w-96 h-96 bg-crimson-600/8 rounded-full blur-[100px]" /></div>
          <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <motion.div variants={stagger} initial="initial" animate="animate">
              <motion.p variants={fadeUp} className="text-xs font-semibold text-crimson-400 uppercase tracking-widest mb-3">Management Console</motion.p>
              <motion.div variants={fadeUp} className="flex items-start justify-between flex-wrap gap-4">
                <div>
                  <h1 className="text-4xl font-bold text-white mb-2" style={{ fontFamily: "Syne,sans-serif" }}>
                    {isAdmin ? "Admin Dashboard" : "Blood Donation Panel"}
                  </h1>
                  <p className="text-obsidian-300">Welcome, {user?.fullName} {isAdmin && <span className="text-amber-400">· Administrator</span>}</p>
                </div>
                {isAdmin && (
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-900/40 border border-amber-700/40 rounded-lg text-amber-400 text-xs font-semibold">
                      <Shield className="w-3.5 h-3.5" /> Admin Access
                    </div>
                    {unreadMsg > 0 && (
                      <div className="flex items-center gap-1.5 px-3 py-1.5 bg-crimson-900/40 border border-crimson-700/40 rounded-lg text-crimson-400 text-xs font-semibold">
                        <Bell className="w-3.5 h-3.5" /> {unreadMsg} new messages
                      </div>
                    )}
                  </div>
                )}
              </motion.div>
            </motion.div>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          {/* Stats */}
          <motion.div initial="initial" whileInView="animate" viewport={{ once: true }} variants={stagger} className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-10">
            {[
              { label: "Registered Donors", value: totalUsers, change: "+12%", icon: Users, color: "text-blue-500", bg: "bg-blue-100 dark:bg-blue-950/60" },
              { label: "Blood Banks", value: banks.length, change: `+${banks.length}`, icon: Droplets, color: "text-crimson-500", bg: "bg-crimson-100 dark:bg-crimson-950/60" },
              { label: "Upcoming Camps", value: camps.filter(c => c.status === "open").length, change: `${camps.length} total`, icon: Activity, color: "text-emerald-500", bg: "bg-emerald-100 dark:bg-emerald-950/60" },
              { label: "Low Stock Alerts", value: lowStock.length, change: `${stock.length} total`, icon: AlertCircle, color: "text-amber-500", bg: "bg-amber-100 dark:bg-amber-950/60" },
            ].map((s) => (
              <motion.div key={s.label} variants={fadeUp} whileHover={{ y: -4, scale: 1.02 }} transition={{ duration: 0.2 }}
                className="bg-white dark:bg-obsidian-900 border border-obsidian-100 dark:border-obsidian-800 rounded-2xl p-5 hover:shadow-[0_0_0_1px_rgba(229,29,42,0.15),0_8px_30px_rgba(0,0,0,0.08)] transition-all duration-300">
                <div className="flex items-center justify-between mb-3">
                  <div className={`w-9 h-9 rounded-xl ${s.bg} flex items-center justify-center`}><s.icon className={`w-[18px] h-[18px] ${s.color}`} /></div>
                  <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400">{s.change}</span>
                </div>
                <p className="text-2xl font-bold text-obsidian-900 dark:text-white mb-0.5" style={{ fontFamily: "Syne,sans-serif" }}>{s.value}</p>
                <p className="text-xs text-obsidian-500 dark:text-obsidian-400">{s.label}</p>
              </motion.div>
            ))}
          </motion.div>

          {/* Tabs */}
          <div className="flex gap-1 bg-obsidian-100 dark:bg-obsidian-800 rounded-xl p-1 w-fit mb-8 flex-wrap">
            {(["overview", "inventory", "alerts", ...(isAdmin ? ["users", "messages"] : [])] as const).map((t) => (
              <button key={t} onClick={() => setActiveTab(t as any)}
                className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all capitalize ${activeTab === t ? "bg-white dark:bg-obsidian-700 text-obsidian-900 dark:text-white shadow-sm" : "text-obsidian-500 dark:text-obsidian-400"}`}>
                {t}
                {t === "messages" && unreadMsg > 0 && <span className="ml-1.5 text-[10px] bg-crimson-600 text-white px-1.5 py-0.5 rounded-full">{unreadMsg}</span>}
              </button>
            ))}
          </div>

          {/* Overview */}
          {activeTab === "overview" && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {features.map((f) => (
                  <PremiumCard key={f.href} modalContent={
                    <div className="p-6">
                      <h3 className="text-xl font-bold text-obsidian-900 dark:text-white mb-3" style={{ fontFamily: "Syne,sans-serif" }}>{f.title}</h3>
                      <p className="text-obsidian-600 dark:text-obsidian-300 mb-5">{f.desc}</p>
                      <Link href={f.href} className="inline-flex items-center gap-2 px-5 py-2.5 bg-crimson-600 hover:bg-crimson-700 text-white rounded-xl text-sm font-semibold">Open <ArrowRight className="w-4 h-4" /></Link>
                    </div>
                  }>
                    <div className="p-5 flex items-center gap-4">
                      <div className={`w-12 h-12 rounded-xl bg-${f.color}-100 dark:bg-${f.color}-950/60 text-${f.color}-600 dark:text-${f.color}-400 flex items-center justify-center flex-shrink-0`}><f.icon className="w-6 h-6" /></div>
                      <div className="flex-1 min-w-0">
                        <h3 className="font-bold text-obsidian-900 dark:text-white mb-0.5" style={{ fontFamily: "Syne,sans-serif" }}>{f.title}</h3>
                        <p className="text-xs text-obsidian-500 dark:text-obsidian-400 leading-relaxed">{f.desc}</p>
                      </div>
                      <ArrowRight className="w-4 h-4 text-obsidian-300 flex-shrink-0" />
                    </div>
                  </PremiumCard>
                ))}
              </div>
              <div className="bg-white dark:bg-obsidian-900 border border-obsidian-100 dark:border-obsidian-800 rounded-2xl p-6">
                <h3 className="font-bold text-obsidian-900 dark:text-white mb-4" style={{ fontFamily: "Syne,sans-serif" }}>Export Reports</h3>
                <div className="flex flex-wrap gap-3">
                  <button onClick={() => exportToCSV(banks, "blood-banks")} className="flex items-center gap-2 px-4 py-2.5 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 rounded-xl text-sm font-medium hover:bg-emerald-100 transition-colors">Blood Banks CSV</button>
                  <button onClick={() => exportToCSV(camps, "camps")} className="flex items-center gap-2 px-4 py-2.5 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 rounded-xl text-sm font-medium hover:bg-emerald-100 transition-colors">Camps CSV</button>
                  <button onClick={() => exportToPDF("Blood Stock Report", stock)} className="flex items-center gap-2 px-4 py-2.5 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-800 rounded-xl text-sm font-medium hover:bg-red-100 transition-colors">Stock PDF</button>
                  <button onClick={() => exportToPDF("Camp Schedule", camps)} className="flex items-center gap-2 px-4 py-2.5 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-800 rounded-xl text-sm font-medium hover:bg-red-100 transition-colors">Camps PDF</button>
                  {isAdmin && <button onClick={() => exportToCSV(feedbacks, "feedback")} className="flex items-center gap-2 px-4 py-2.5 bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-400 border border-purple-200 dark:border-purple-800 rounded-xl text-sm font-medium hover:bg-purple-100 transition-colors">Feedback CSV</button>}
                </div>
              </div>
            </div>
          )}

          {/* Inventory */}
          {activeTab === "inventory" && (
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }} className="bg-white dark:bg-obsidian-900 border border-obsidian-100 dark:border-obsidian-800 rounded-2xl p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-lg font-bold text-obsidian-900 dark:text-white" style={{ fontFamily: "Syne,sans-serif" }}>Blood Inventory Status</h2>
                {isAdmin && <Link href="/blood-stock" className="text-sm text-crimson-600 dark:text-crimson-400 font-medium hover:underline">Manage →</Link>}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {stock.map((item) => {
                  const pct = Math.round((item.units / item.maxUnits) * 100);
                  return (
                    <motion.div key={item.id} whileHover={{ y: -4, scale: 1.02 }} transition={{ duration: 0.2 }} className="border border-obsidian-100 dark:border-obsidian-700 rounded-xl p-4 hover:border-crimson-300 dark:hover:border-crimson-700 transition-colors">
                      <div className="flex items-center justify-between mb-3">
                        <span className="w-10 h-10 rounded-full bg-crimson-100 dark:bg-crimson-950/60 flex items-center justify-center text-crimson-700 dark:text-crimson-400 font-bold text-sm font-mono">{item.type}</span>
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium capitalize ${item.status === "high" ? "badge-high" : item.status === "medium" ? "badge-medium" : "badge-low"}`}>{item.status}</span>
                      </div>
                      <p className="text-2xl font-bold text-obsidian-900 dark:text-white mb-0.5" style={{ fontFamily: "Syne,sans-serif" }}>{item.units}</p>
                      <p className="text-xs text-obsidian-400 mb-3">of {item.maxUnits} units · {item.component}</p>
                      <div className="h-2 bg-obsidian-100 dark:bg-obsidian-700 rounded-full overflow-hidden">
                        <motion.div initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.8, delay: 0.2 }} className={`h-full rounded-full ${barColor[item.status as keyof typeof barColor]}`} />
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </motion.div>
          )}

          {/* Alerts */}
          {activeTab === "alerts" && (
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }} className="space-y-4">
              {lowStock.map((s, i) => (
                <motion.div key={s.id} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.1 }}
                  className="flex items-start gap-4 p-5 rounded-2xl border bg-red-50 dark:bg-red-950/20 border-red-200 dark:border-red-900">
                  <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-sm font-bold text-red-700 dark:text-red-400">{s.type} — Critical Low</span>
                      <span className="text-xs text-red-500 bg-red-100 dark:bg-red-950/60 px-2 py-0.5 rounded-full">{s.bankName}</span>
                    </div>
                    <p className="text-sm text-obsidian-600 dark:text-obsidian-300">Only {s.units} units remaining ({s.component}) in {s.district}.</p>
                  </div>
                  <Link href="/blood-stock" className="text-xs px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg font-medium transition-colors flex-shrink-0">Update</Link>
                </motion.div>
              ))}
              {lowStock.length === 0 && (
                <div className="flex items-center gap-2 p-4 bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900 rounded-2xl">
                  <CheckCircle className="w-5 h-5 text-emerald-600 flex-shrink-0" />
                  <p className="text-sm text-emerald-700 dark:text-emerald-300">All blood types are within normal levels.</p>
                </div>
              )}
            </motion.div>
          )}

          {/* Users (Admin only) */}
          {activeTab === "users" && isAdmin && (
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }} className="bg-white dark:bg-obsidian-900 border border-obsidian-100 dark:border-obsidian-800 rounded-2xl p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-lg font-bold text-obsidian-900 dark:text-white" style={{ fontFamily: "Syne,sans-serif" }}>Registered Users ({users.filter(u => u.role === "user").length})</h2>
                <button onClick={() => exportToCSV(users.filter(u => u.role === "user").map(u => ({ name: u.fullName, email: u.email, district: u.district, bloodType: u.bloodType, joined: u.createdAt })), "users")} className="flex items-center gap-1.5 px-3 py-2 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 rounded-lg text-xs font-medium hover:bg-emerald-100 transition-colors">Export CSV</button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-obsidian-100 dark:border-obsidian-700">
                      {["Name", "Email", "District", "Blood Type", "Joined"].map(h => (
                        <th key={h} className="text-left text-xs font-semibold text-obsidian-500 dark:text-obsidian-400 uppercase tracking-wider py-3 px-2">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {users.filter(u => u.role === "user").map(u => (
                      <tr key={u.id} className="border-b border-obsidian-50 dark:border-obsidian-800 hover:bg-obsidian-50 dark:hover:bg-obsidian-800/50 transition-colors">
                        <td className="py-3 px-2">
                          <div className="flex items-center gap-2">
                            <div className="w-7 h-7 rounded-full bg-gradient-to-br from-crimson-500 to-crimson-700 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">{u.avatar}</div>
                            <span className="font-medium text-obsidian-900 dark:text-white">{u.fullName}</span>
                          </div>
                        </td>
                        <td className="py-3 px-2 text-obsidian-600 dark:text-obsidian-300">{u.email}</td>
                        <td className="py-3 px-2 text-obsidian-600 dark:text-obsidian-300">{u.district}</td>
                        <td className="py-3 px-2"><span className="font-mono text-crimson-600 dark:text-crimson-400 text-xs font-bold">{u.bloodType}</span></td>
                        <td className="py-3 px-2 text-obsidian-400">{new Date(u.createdAt).toLocaleDateString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {users.filter(u => u.role === "user").length === 0 && (
                  <div className="text-center py-12 text-obsidian-400"><p className="text-sm">No registered users yet.</p></div>
                )}
              </div>
            </motion.div>
          )}

          {/* Messages (Admin only) */}
          {activeTab === "messages" && isAdmin && (
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }} className="bg-white dark:bg-obsidian-900 border border-obsidian-100 dark:border-obsidian-800 rounded-2xl p-6">
              <h2 className="text-lg font-bold text-obsidian-900 dark:text-white mb-6" style={{ fontFamily: "Syne,sans-serif" }}>User Messages</h2>
              {messages.length === 0 ? (
                <div className="text-center py-12 text-obsidian-400"><p className="text-sm">No messages yet.</p></div>
              ) : (
                <div className="space-y-3">
                  {messages.slice().reverse().map(msg => (
                    <div key={msg.id} onClick={() => markMessageRead(msg.id)} className={`p-4 rounded-xl border cursor-pointer transition-all ${!msg.read ? "bg-crimson-50/50 dark:bg-crimson-950/20 border-crimson-100 dark:border-crimson-900" : "bg-obsidian-50 dark:bg-obsidian-800/50 border-obsidian-100 dark:border-obsidian-700"}`}>
                      <div className="flex items-center justify-between mb-1.5">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-full bg-gradient-to-br from-crimson-500 to-crimson-700 flex items-center justify-center text-white text-xs font-bold">{msg.fromName.split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase()}</div>
                          <span className="text-sm font-semibold text-obsidian-900 dark:text-white">{msg.fromName}</span>
                          {!msg.read && <span className="w-2 h-2 bg-crimson-500 rounded-full" />}
                        </div>
                        <span className="text-xs text-obsidian-400">{new Date(msg.createdAt).toLocaleDateString()}</span>
                      </div>
                      <p className="text-sm font-medium text-obsidian-800 dark:text-obsidian-200">{msg.subject}</p>
                      <p className="text-xs text-obsidian-400 mt-0.5 truncate">{msg.body}</p>
                      <a href={`mailto:${msg.fromEmail}?subject=Re: ${msg.subject}`} onClick={e => e.stopPropagation()} className="inline-flex items-center gap-1 mt-2 text-xs text-crimson-600 dark:text-crimson-400 font-medium hover:underline">Reply via email →</a>
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          )}
        </div>
      </div>
    </PageWrapper>
  );
}
