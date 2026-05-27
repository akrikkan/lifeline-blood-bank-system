"use client";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Shield, Users, Droplets, Calendar, MessageSquare, Star, Bell,
  Download, Send, AlertCircle, CheckCircle, Mail, Reply, Trash2,
} from "lucide-react";
import PageWrapper from "@/components/PageWrapper";
import { useAuth } from "@/components/AuthContext";
import { useDB } from "@/components/useDB";
import Link from "next/link";
import { useRouter } from "next/navigation";

const stagger = { animate: { transition: { staggerChildren: 0.06 } } };
const fadeUp  = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] } },
};

// ─── FeedbackAdminCard ────────────────────────────────────────────────────────
function FeedbackAdminCard({ fb }: { fb: any }) {
  const [replying,      setReplying]      = useState(false);
  const [replyText,     setReplyText]     = useState("");
  const [loading,       setLoading]       = useState(false);
  const [localReply,    setLocalReply]    = useState<string>(fb.reply || "");
  const [localRepliedAt, setLocalRepliedAt] = useState<string | null>(fb.repliedAt || null);

  async function submitReply() {
    if (!replyText.trim()) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/feedback/${fb.id}/reply`, {
        method:  "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ reply: replyText }),
      });
      if (!res.ok) throw new Error("Failed to submit reply");
      const updated = await res.json();
      setLocalReply(updated.reply);
      setLocalRepliedAt(updated.repliedAt);
      setReplying(false);
      setReplyText("");
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  async function deleteReply() {
    if (!confirm("Remove this reply?")) return;
    try {
      const res = await fetch(`/api/feedback/${fb.id}/reply`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to delete reply");
      setLocalReply("");
      setLocalRepliedAt(null);
    } catch (e) {
      console.error(e);
    }
  }

  const initials = fb.userName
    .split(" ")
    .map((n: string) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="p-4 bg-obsidian-50 dark:bg-obsidian-800 rounded-xl border border-obsidian-100 dark:border-obsidian-700">
      {/* Header */}
      <div className="flex items-start justify-between mb-2">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-crimson-500 to-crimson-700 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
            {initials}
          </div>
          <div>
            <p className="text-sm font-semibold text-obsidian-900 dark:text-white">{fb.userName}</p>
            <p className="text-xs text-obsidian-400">
              {fb.userEmail}{fb.category ? ` · ${fb.category}` : ""}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          {Array.from({ length: 5 }).map((_, i) => (
            <Star key={i} className={`w-4 h-4 ${i < fb.rating ? "text-amber-400 fill-amber-400" : "text-obsidian-300 dark:text-obsidian-600"}`} />
          ))}
        </div>
      </div>

      {/* Message */}
      <p className="text-sm text-obsidian-700 dark:text-obsidian-300 leading-relaxed">{fb.message}</p>
      <p className="text-xs text-obsidian-300 dark:text-obsidian-600 mt-1 mb-3">
        {new Date(fb.createdAt).toLocaleString()}
      </p>

      {/* Existing reply */}
      {localReply && (
        <div className="mb-3 pl-3 border-l-2 border-crimson-400 bg-crimson-50/40 dark:bg-crimson-950/20 rounded-r-lg p-3">
          <div className="flex items-center justify-between mb-1">
            <p className="text-[10px] font-semibold text-crimson-500 uppercase tracking-wider">Admin Reply</p>
            <div className="flex items-center gap-2">
              {localRepliedAt && (
                <span className="text-[10px] text-obsidian-400">{new Date(localRepliedAt).toLocaleString()}</span>
              )}
              <button
                onClick={deleteReply}
                className="text-obsidian-300 hover:text-red-500 transition-colors"
                title="Remove reply"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          </div>
          <p className="text-sm text-obsidian-700 dark:text-obsidian-300 leading-relaxed">{localReply}</p>
        </div>
      )}

      {/* Reply controls */}
      {replying ? (
        <div className="mt-2 space-y-2">
          <textarea
            rows={3}
            value={replyText}
            onChange={e => setReplyText(e.target.value)}
            placeholder="Write your reply to this user…"
            className="w-full px-3 py-2.5 rounded-lg border border-obsidian-200 dark:border-obsidian-600 bg-white dark:bg-obsidian-900 text-sm text-obsidian-900 dark:text-obsidian-100 focus:outline-none focus:ring-2 focus:ring-crimson-500 resize-none transition-all placeholder:text-obsidian-300 dark:placeholder:text-obsidian-600"
          />
          <div className="flex gap-2">
            <motion.button
              whileTap={{ scale: 0.97 }}
              onClick={submitReply}
              disabled={!replyText.trim() || loading}
              className="flex items-center gap-1.5 px-4 py-2 bg-crimson-600 hover:bg-crimson-700 disabled:opacity-50 text-white text-xs font-semibold rounded-lg transition-colors"
            >
              <Send className="w-3 h-3" />
              {loading ? "Sending…" : localReply ? "Update Reply" : "Send Reply"}
            </motion.button>
            <button
              onClick={() => { setReplying(false); setReplyText(""); }}
              className="px-4 py-2 text-xs text-obsidian-500 dark:text-obsidian-400 bg-obsidian-100 dark:bg-obsidian-700 rounded-lg hover:bg-obsidian-200 dark:hover:bg-obsidian-600 transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <button
          onClick={() => { setReplying(true); setReplyText(localReply); }}
          className="flex items-center gap-1.5 text-xs text-crimson-600 dark:text-crimson-400 font-medium hover:underline mt-1"
        >
          <Reply className="w-3.5 h-3.5" />
          {localReply ? "Edit Reply" : "Reply"}
        </button>
      )}
    </div>
  );
}

// ─── AdminPage ────────────────────────────────────────────────────────────────
export default function AdminPage() {
  const { isAdmin, users, messages, sendNotificationToAll, markMessageRead } = useAuth();
  const { banks, camps, stock, feedbacks, exportToCSV, exportToPDF } = useDB();
  const router = useRouter();

  const [tab, setTab] = useState<"overview" | "users" | "messages" | "feedback" | "broadcast">("overview");
  const [broadcastSubject, setBroadcastSubject] = useState("");
  const [broadcastMsg,     setBroadcastMsg]     = useState("");
  const [broadcastSent,    setBroadcastSent]    = useState(false);
  const [viewMsg,          setViewMsg]          = useState<string | null>(null);

  if (!isAdmin) {
    router.push("/hospital-panel");
    return null;
  }

  const realUsers  = users.filter(u => u.role === "user");
  const unreadMsg  = messages.filter(m => !m.read).length;
  const lowStock   = stock.filter(s => s.status === "low");
  const avgRating  = feedbacks.length
    ? (feedbacks.reduce((sum, f) => sum + f.rating, 0) / feedbacks.length).toFixed(1)
    : "—";

  function sendBroadcast() {
    if (!broadcastSubject || !broadcastMsg) return;
    sendNotificationToAll(broadcastSubject, broadcastMsg);
    setBroadcastSent(true);
    setTimeout(() => {
      setBroadcastSent(false);
      setBroadcastSubject("");
      setBroadcastMsg("");
    }, 3000);
  }

  const selectedMsg = messages.find(m => m.id === viewMsg);

  const inputCls =
    "w-full px-4 py-3 rounded-xl border border-obsidian-200 dark:border-obsidian-700 bg-white dark:bg-obsidian-900 text-obsidian-900 dark:text-obsidian-100 text-sm focus:outline-none focus:ring-2 focus:ring-crimson-500 transition-all";

  return (
    <PageWrapper>
      <div className="bg-obsidian-50 dark:bg-obsidian-950 min-h-screen">

        {/* ── Header ── */}
        <div className="bg-gradient-to-br from-obsidian-950 via-amber-950/20 to-obsidian-950 py-12 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-72 h-72 bg-amber-600/8 rounded-full blur-[80px]" />
          <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <motion.div variants={stagger} initial="initial" animate="animate">
              <motion.div variants={fadeUp} className="flex items-center gap-2 mb-2">
                <div className="w-6 h-6 rounded-lg bg-amber-500 flex items-center justify-center">
                  <Shield className="w-3.5 h-3.5 text-white" />
                </div>
                <span className="text-xs font-semibold text-amber-400 uppercase tracking-widest">Admin Only</span>
              </motion.div>
              <motion.h1 variants={fadeUp} className="text-3xl font-bold text-white mb-1" style={{ fontFamily: "Syne,sans-serif" }}>
                Admin Dashboard
              </motion.h1>
              <motion.p variants={fadeUp} className="text-obsidian-300 text-sm">
                Full control — manage users, data, notifications, and reports.
              </motion.p>
            </motion.div>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">

          {/* ── Stats ── */}
          <motion.div initial="initial" animate="animate" variants={stagger} className="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-8">
            {[
              { label: "Total Users", val: realUsers.length, icon: Users, color: "text-blue-500", bg: "bg-blue-100 dark:bg-blue-950/60" },
              { label: "Blood Banks", val: banks.length, icon: Droplets, color: "text-crimson-500", bg: "bg-crimson-100 dark:bg-crimson-950/60" },
              { label: "Camps", val: camps.length, icon: Calendar, color: "text-amber-500", bg: "bg-amber-100 dark:bg-amber-950/60" },
              { label: "Messages", val: messages.length, icon: MessageSquare, color: "text-purple-500", bg: "bg-purple-100 dark:bg-purple-950/60", badge: unreadMsg },
              { label: "Avg Rating", val: avgRating, icon: Star, color: "text-emerald-500", bg: "bg-emerald-100 dark:bg-emerald-950/60" },
            ].map((s) => (
              <motion.div key={s.label} variants={fadeUp} className="bg-white dark:bg-obsidian-900 border border-obsidian-100 dark:border-obsidian-800 rounded-2xl p-4 relative">
                <div className="flex items-center justify-between mb-2">
                  <div className={`w-8 h-8 rounded-lg ${s.bg} flex items-center justify-center`}>
                    <s.icon className={`w-4 h-4 ${s.color}`} />
                  </div>
                  {s.badge && s.badge > 0 && (
                    <span className="text-[10px] bg-crimson-600 text-white px-1.5 py-0.5 rounded-full font-bold">{s.badge}</span>
                  )}
                </div>
                <p className="text-xl font-bold text-obsidian-900 dark:text-white" style={{ fontFamily: "Syne,sans-serif" }}>{s.val}</p>
                <p className="text-xs text-obsidian-500 dark:text-obsidian-400">{s.label}</p>
              </motion.div>
            ))}
          </motion.div>

          {/* ── Low stock alert ── */}
          {lowStock.length > 0 && (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
              className="bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800 rounded-2xl p-4 mb-6 flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 flex-shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="text-sm font-semibold text-red-700 dark:text-red-400">{lowStock.length} blood type(s) critically low</p>
                <p className="text-xs text-red-600/70 dark:text-red-400/70">{lowStock.map(s => `${s.type} (${s.units} units)`).join(" · ")}</p>
              </div>
              <Link href="/blood-stock" className="text-xs bg-red-600 hover:bg-red-700 text-white px-3 py-1.5 rounded-lg font-medium transition-colors flex-shrink-0">
                Manage
              </Link>
            </motion.div>
          )}

          {/* ── Tabs ── */}
          <div className="flex gap-1 bg-obsidian-100 dark:bg-obsidian-800 rounded-xl p-1 w-fit mb-6 flex-wrap">
            {(["overview", "users", "messages", "feedback", "broadcast"] as const).map(t => (
              <button key={t} onClick={() => setTab(t)}
                className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all capitalize ${tab === t ? "bg-white dark:bg-obsidian-700 text-obsidian-900 dark:text-white shadow-sm" : "text-obsidian-500 dark:text-obsidian-400"}`}>
                {t}
                {t === "messages" && unreadMsg > 0 && (
                  <span className="ml-1.5 text-[10px] bg-crimson-600 text-white px-1.5 py-0.5 rounded-full">{unreadMsg}</span>
                )}
              </button>
            ))}
          </div>

          {/* ════════════ OVERVIEW ════════════ */}
          {tab === "overview" && (
            <motion.div initial="initial" animate="animate" variants={stagger} className="space-y-6">
              <motion.div variants={fadeUp} className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[
                  { label: "Manage Blood Banks", href: "/blood-banks",  color: "bg-emerald-600 hover:bg-emerald-700" },
                  { label: "Manage Camps",        href: "/camp-schedule", color: "bg-amber-600 hover:bg-amber-700" },
                  { label: "Update Blood Stock",  href: "/blood-stock",  color: "bg-blue-600 hover:bg-blue-700" },
                  { label: "View Feedback",       href: "/feedback",     color: "bg-purple-600 hover:bg-purple-700" },
                ].map(l => (
                  <Link key={l.label} href={l.href}
                    className={`${l.color} text-white font-semibold text-sm py-3 px-4 rounded-xl text-center transition-colors`}>
                    {l.label}
                  </Link>
                ))}
              </motion.div>

              <motion.div variants={fadeUp} className="bg-white dark:bg-obsidian-900 border border-obsidian-100 dark:border-obsidian-800 rounded-2xl p-6">
                <div className="flex items-center gap-2 mb-4">
                  <Download className="w-5 h-5 text-crimson-500" />
                  <h3 className="font-bold text-obsidian-900 dark:text-white" style={{ fontFamily: "Syne,sans-serif" }}>Export All Data</h3>
                </div>
                <div className="flex flex-wrap gap-3">
                  <button onClick={() => exportToCSV(realUsers.map(u => ({ name: u.fullName, email: u.email, district: u.district, bloodType: u.bloodType, joined: u.createdAt })), "users")}
                    className="flex items-center gap-2 px-4 py-2 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-800 rounded-lg text-xs font-medium hover:bg-blue-100 transition-colors">
                    <Download className="w-3.5 h-3.5" />Users CSV
                  </button>
                  <button onClick={() => exportToCSV(banks, "blood-banks")}
                    className="flex items-center gap-2 px-4 py-2 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 rounded-lg text-xs font-medium hover:bg-emerald-100 transition-colors">
                    <Download className="w-3.5 h-3.5" />Banks CSV
                  </button>
                  <button onClick={() => exportToCSV(camps, "camps")}
                    className="flex items-center gap-2 px-4 py-2 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800 rounded-lg text-xs font-medium hover:bg-amber-100 transition-colors">
                    <Download className="w-3.5 h-3.5" />Camps CSV
                  </button>
                  <button onClick={() => exportToCSV(feedbacks, "feedback")}
                    className="flex items-center gap-2 px-4 py-2 bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-400 border border-purple-200 dark:border-purple-800 rounded-lg text-xs font-medium hover:bg-purple-100 transition-colors">
                    <Download className="w-3.5 h-3.5" />Feedback CSV
                  </button>
                  <button onClick={() => exportToPDF("Full Blood Stock Report", stock)}
                    className="flex items-center gap-2 px-4 py-2 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-800 rounded-lg text-xs font-medium hover:bg-red-100 transition-colors">
                    <Download className="w-3.5 h-3.5" />Stock PDF
                  </button>
                  <button onClick={() => exportToPDF("Camp Schedule Report", camps)}
                    className="flex items-center gap-2 px-4 py-2 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-800 rounded-lg text-xs font-medium hover:bg-red-100 transition-colors">
                    <Download className="w-3.5 h-3.5" />Camps PDF
                  </button>
                </div>
              </motion.div>

              <motion.div variants={fadeUp} className="bg-white dark:bg-obsidian-900 border border-obsidian-100 dark:border-obsidian-800 rounded-2xl p-6">
                <h3 className="font-bold text-obsidian-900 dark:text-white mb-4" style={{ fontFamily: "Syne,sans-serif" }}>Recent Signups</h3>
                {realUsers.length === 0 ? (
                  <p className="text-sm text-obsidian-400">No users registered yet.</p>
                ) : (
                  <div className="space-y-2">
                    {realUsers.slice(-5).reverse().map(u => (
                      <div key={u.id} className="flex items-center gap-3 p-3 bg-obsidian-50 dark:bg-obsidian-800 rounded-xl">
                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-crimson-500 to-crimson-700 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">{u.avatar}</div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-obsidian-900 dark:text-white truncate">{u.fullName}</p>
                          <p className="text-xs text-obsidian-400 truncate">{u.email} · {u.district}</p>
                        </div>
                        <span className="text-xs font-mono text-crimson-600 dark:text-crimson-400 bg-crimson-100 dark:bg-crimson-950/40 px-2 py-0.5 rounded-full font-bold">{u.bloodType}</span>
                        <span className="text-xs text-obsidian-300 dark:text-obsidian-600 flex-shrink-0">{new Date(u.createdAt).toLocaleDateString()}</span>
                      </div>
                    ))}
                  </div>
                )}
              </motion.div>
            </motion.div>
          )}

          {/* ════════════ USERS ════════════ */}
          {tab === "users" && (
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}
              className="bg-white dark:bg-obsidian-900 border border-obsidian-100 dark:border-obsidian-800 rounded-2xl p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-lg font-bold text-obsidian-900 dark:text-white" style={{ fontFamily: "Syne,sans-serif" }}>
                  All Users ({realUsers.length})
                </h2>
                <button onClick={() => exportToCSV(realUsers.map(u => ({ name: u.fullName, email: u.email, dob: u.dob, address: u.address, district: u.district, bloodType: u.bloodType, joined: u.createdAt })), "users-full")}
                  className="flex items-center gap-1.5 px-3 py-2 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 rounded-lg text-xs font-medium hover:bg-emerald-100 transition-colors">
                  <Download className="w-3.5 h-3.5" /> Export CSV
                </button>
              </div>
              {realUsers.length === 0 ? (
                <div className="text-center py-12 text-obsidian-400">
                  <Users className="w-12 h-12 mx-auto mb-3 opacity-30" />
                  <p className="text-sm">No registered users yet.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm min-w-[700px]">
                    <thead>
                      <tr className="border-b border-obsidian-100 dark:border-obsidian-700">
                        {["User", "Email", "DOB", "Address", "District", "Blood", "Joined"].map(h => (
                          <th key={h} className="text-left text-[10px] font-semibold text-obsidian-400 uppercase tracking-wider py-3 px-2 whitespace-nowrap">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {realUsers.map(u => (
                        <tr key={u.id} className="border-b border-obsidian-50 dark:border-obsidian-800 hover:bg-obsidian-50 dark:hover:bg-obsidian-800/40 transition-colors">
                          <td className="py-3 px-2">
                            <div className="flex items-center gap-2">
                              <div className="w-7 h-7 rounded-full bg-gradient-to-br from-crimson-500 to-crimson-700 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">{u.avatar}</div>
                              <span className="font-medium text-obsidian-900 dark:text-white whitespace-nowrap">{u.fullName}</span>
                            </div>
                          </td>
                          <td className="py-3 px-2 text-obsidian-600 dark:text-obsidian-300 text-xs">{u.email}</td>
                          <td className="py-3 px-2 text-obsidian-500 dark:text-obsidian-400 text-xs whitespace-nowrap">{u.dob}</td>
                          <td className="py-3 px-2 text-obsidian-500 dark:text-obsidian-400 text-xs max-w-[140px] truncate">{u.address}</td>
                          <td className="py-3 px-2 text-obsidian-600 dark:text-obsidian-300 text-xs">{u.district}</td>
                          <td className="py-3 px-2"><span className="font-mono text-crimson-600 dark:text-crimson-400 text-xs font-bold">{u.bloodType}</span></td>
                          <td className="py-3 px-2 text-obsidian-400 text-xs whitespace-nowrap">{new Date(u.createdAt).toLocaleDateString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </motion.div>
          )}

          {/* ════════════ MESSAGES ════════════ */}
          {tab === "messages" && (
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}
              className="bg-white dark:bg-obsidian-900 border border-obsidian-100 dark:border-obsidian-800 rounded-2xl p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-lg font-bold text-obsidian-900 dark:text-white" style={{ fontFamily: "Syne,sans-serif" }}>
                  User Messages ({messages.length})
                </h2>
                {unreadMsg > 0 && (
                  <span className="text-xs bg-crimson-600 text-white px-2.5 py-1 rounded-full font-semibold">{unreadMsg} unread</span>
                )}
              </div>
              {messages.length === 0 ? (
                <div className="text-center py-12 text-obsidian-400">
                  <MessageSquare className="w-12 h-12 mx-auto mb-3 opacity-30" />
                  <p className="text-sm">No messages yet.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {messages.slice().reverse().map(msg => (
                    <motion.div key={msg.id} whileHover={{ scale: 1.005 }}
                      onClick={() => { setViewMsg(msg.id); markMessageRead(msg.id); }}
                      className={`p-4 rounded-xl border cursor-pointer transition-all ${!msg.read ? "bg-crimson-50/40 dark:bg-crimson-950/15 border-crimson-100 dark:border-crimson-900" : "bg-obsidian-50 dark:bg-obsidian-800/40 border-obsidian-100 dark:border-obsidian-700"}`}>
                      <div className="flex items-center justify-between mb-1.5">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-full bg-gradient-to-br from-crimson-500 to-crimson-700 flex items-center justify-center text-white text-xs font-bold">
                            {msg.fromName.split(" ").map((n: string) => n[0]).join("").slice(0, 2).toUpperCase()}
                          </div>
                          <span className="text-sm font-semibold text-obsidian-900 dark:text-white">{msg.fromName}</span>
                          {!msg.read && <span className="w-2 h-2 bg-crimson-500 rounded-full" />}
                          <span className="text-xs text-obsidian-400">{msg.fromEmail}</span>
                        </div>
                        <span className="text-xs text-obsidian-400">{new Date(msg.createdAt).toLocaleDateString()}</span>
                      </div>
                      <p className="text-sm font-medium text-obsidian-800 dark:text-obsidian-200">{msg.subject}</p>
                      <p className="text-xs text-obsidian-400 mt-0.5 truncate">{msg.body}</p>
                      <a href={`mailto:${msg.fromEmail}?subject=Re: ${encodeURIComponent(msg.subject)}`}
                        onClick={e => e.stopPropagation()}
                        className="inline-flex items-center gap-1 mt-2 text-xs text-crimson-600 dark:text-crimson-400 font-medium hover:underline">
                        <Mail className="w-3 h-3" /> Reply via email
                      </a>
                    </motion.div>
                  ))}
                </div>
              )}
            </motion.div>
          )}

          {/* ════════════ FEEDBACK ════════════ */}
          {tab === "feedback" && (
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}
              className="bg-white dark:bg-obsidian-900 border border-obsidian-100 dark:border-obsidian-800 rounded-2xl p-6">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="text-lg font-bold text-obsidian-900 dark:text-white" style={{ fontFamily: "Syne,sans-serif" }}>
                    All Feedback ({feedbacks.length})
                  </h2>
                  {feedbacks.length > 0 && (
                    <p className="text-sm text-obsidian-500 dark:text-obsidian-400 mt-0.5">
                      Average rating: <span className="text-amber-500 font-semibold">{avgRating} ★</span>
                    </p>
                  )}
                </div>
                <button onClick={() => exportToCSV(feedbacks, "feedback")}
                  className="flex items-center gap-1.5 px-3 py-2 bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-400 border border-purple-200 dark:border-purple-800 rounded-lg text-xs font-medium hover:bg-purple-100 transition-colors">
                  <Download className="w-3.5 h-3.5" /> Export CSV
                </button>
              </div>

              {feedbacks.length === 0 ? (
                <div className="text-center py-12 text-obsidian-400">
                  <Star className="w-12 h-12 mx-auto mb-3 opacity-30" />
                  <p className="text-sm">No feedback yet.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {feedbacks.slice().reverse().map(fb => (
                    <FeedbackAdminCard key={fb.id} fb={fb} />
                  ))}
                </div>
              )}
            </motion.div>
          )}

          {/* ════════════ BROADCAST ════════════ */}
          {tab === "broadcast" && (
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}
              className="bg-white dark:bg-obsidian-900 border border-obsidian-100 dark:border-obsidian-800 rounded-2xl p-6 max-w-2xl">
              <div className="flex items-center gap-2 mb-6">
                <Bell className="w-5 h-5 text-crimson-500" />
                <h2 className="text-lg font-bold text-obsidian-900 dark:text-white" style={{ fontFamily: "Syne,sans-serif" }}>
                  Broadcast Notification
                </h2>
              </div>
              <p className="text-sm text-obsidian-500 dark:text-obsidian-400 mb-6">
                Send a notification to all{" "}
                <span className="font-semibold text-obsidian-900 dark:text-white">{realUsers.length} registered users</span>.
              </p>
              {broadcastSent ? (
                <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}
                  className="flex items-center gap-3 p-5 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-xl">
                  <CheckCircle className="w-6 h-6 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
                  <div>
                    <p className="font-semibold text-emerald-700 dark:text-emerald-400">Broadcast sent successfully!</p>
                    <p className="text-sm text-emerald-600/80 dark:text-emerald-500/80">Notification delivered to {realUsers.length} users.</p>
                  </div>
                </motion.div>
              ) : (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-obsidian-700 dark:text-obsidian-300 mb-1.5">Subject *</label>
                    <input type="text" value={broadcastSubject} onChange={e => setBroadcastSubject(e.target.value)}
                      placeholder="Notification subject…" className={inputCls} />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-obsidian-700 dark:text-obsidian-300 mb-1.5">Message *</label>
                    <textarea rows={5} value={broadcastMsg} onChange={e => setBroadcastMsg(e.target.value)}
                      placeholder="Write your message to all users…" className={inputCls + " resize-none"} />
                  </div>
                  <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} onClick={sendBroadcast}
                    disabled={!broadcastSubject || !broadcastMsg}
                    className="flex items-center gap-2 px-6 py-3 bg-crimson-600 hover:bg-crimson-700 disabled:opacity-50 text-white font-semibold rounded-xl text-sm transition-colors shadow-glow-red">
                    <Send className="w-4 h-4" /> Send to All {realUsers.length} Users
                  </motion.button>
                  <p className="text-xs text-obsidian-400">
                    This notification will appear in each user's bell menu.
                  </p>
                </div>
              )}
            </motion.div>
          )}
        </div>
      </div>

      {/* ── Message detail modal ── */}
      <AnimatePresence>
        {viewMsg && selectedMsg && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setViewMsg(null)} />
            <motion.div initial={{ opacity: 0, scale: 0.92, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 20 }} transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              className="relative bg-white dark:bg-obsidian-900 border border-obsidian-100 dark:border-obsidian-700 rounded-2xl shadow-2xl max-w-lg w-full z-10 p-6">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-crimson-500 to-crimson-700 flex items-center justify-center text-white font-bold">
                  {selectedMsg.fromName.split(" ").map((n: string) => n[0]).join("").slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <p className="font-semibold text-obsidian-900 dark:text-white">{selectedMsg.fromName}</p>
                  <p className="text-xs text-obsidian-500">{selectedMsg.fromEmail}</p>
                </div>
                <span className="ml-auto text-xs text-obsidian-400">{new Date(selectedMsg.createdAt).toLocaleString()}</span>
              </div>
              <h3 className="text-lg font-bold text-obsidian-900 dark:text-white mb-3" style={{ fontFamily: "Syne,sans-serif" }}>
                {selectedMsg.subject}
              </h3>
              <div className="bg-obsidian-50 dark:bg-obsidian-800 rounded-xl p-4 mb-5">
                <p className="text-sm text-obsidian-700 dark:text-obsidian-300 leading-relaxed whitespace-pre-wrap">{selectedMsg.body}</p>
              </div>
              <div className="flex gap-3">
                <a href={`mailto:${selectedMsg.fromEmail}?subject=Re: ${encodeURIComponent(selectedMsg.subject)}`}
                  className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-crimson-600 hover:bg-crimson-700 text-white font-semibold rounded-xl text-sm transition-colors">
                  <Mail className="w-4 h-4" /> Reply via Email
                </a>
                <button onClick={() => setViewMsg(null)}
                  className="px-5 py-2.5 bg-obsidian-100 dark:bg-obsidian-800 text-obsidian-700 dark:text-obsidian-300 rounded-xl text-sm font-medium hover:bg-obsidian-200 dark:hover:bg-obsidian-700 transition-colors">
                  Close
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </PageWrapper>
  );
}