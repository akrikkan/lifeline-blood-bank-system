"use client";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Mail, Phone, MapPin, Send, CheckCircle, Clock, MessageSquare, Inbox, Shield, Eye } from "lucide-react";
import PageWrapper from "@/components/PageWrapper";
import { useAuth } from "@/components/AuthContext";

const stagger = { animate: { transition: { staggerChildren: 0.09 } } };
const fadeUp = { initial: { opacity: 0, y: 24 }, animate: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] } } };

export default function ContactPage() {
  const { user, isAdmin, sendMessage, messages, markMessageRead, unreadMessages } = useAuth();
  const [sent, setSent] = useState(false);
  const [form, setForm] = useState({ subject: "", body: "" });
  const [viewMsg, setViewMsg] = useState<string | null>(null);

  function handleSubmit() {
    if (!form.subject || !form.body) return;
    sendMessage(form.subject, form.body);
    setSent(true);
    setForm({ subject: "", body: "" });
  }

  const selectedMsg = messages.find(m => m.id === viewMsg);

  return (
    <PageWrapper>
      <div className="bg-white dark:bg-obsidian-950 min-h-screen">
        {/* Hero */}
        <div className="bg-gradient-to-br from-obsidian-950 to-obsidian-900 py-14 relative overflow-hidden">
          <div className="absolute top-0 left-1/4 w-72 h-72 bg-crimson-600/8 rounded-full blur-[80px]" />
          <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <motion.div variants={stagger} initial="initial" animate="animate">
              <motion.p variants={fadeUp} className="text-xs font-semibold text-crimson-400 uppercase tracking-widest mb-3">Get In Touch</motion.p>
              <motion.h1 variants={fadeUp} className="text-4xl font-bold text-white mb-2" style={{ fontFamily: "Syne,sans-serif" }}>Contact Us</motion.h1>
              <motion.p variants={fadeUp} className="text-obsidian-300">Have a question or need help? We're here to assist donors, hospitals, and partners.</motion.p>
            </motion.div>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="grid lg:grid-cols-5 gap-12">
            {/* Info */}
            <motion.div initial={{ opacity: 0, x: -40 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ duration: 0.6 }} className="lg:col-span-2 space-y-6">
              <div>
                <h2 className="text-2xl font-bold text-obsidian-900 dark:text-white mb-4" style={{ fontFamily: "Syne,sans-serif" }}>Let's Talk</h2>
                <p className="text-obsidian-600 dark:text-obsidian-300 leading-relaxed">Whether you're a donor, hospital administrator, or volunteer — reach out and our team will respond within 24 hours.</p>
              </div>
              <div className="space-y-4">
                {([[Mail, "Email", "support@lifeline.lk"], [Phone, "Phone", "+94 11 234 5678"], [MapPin, "Address", "Colombo, Western Province, Sri Lanka"], [Clock, "Office Hours", "Mon–Fri, 8am – 6pm (SLST)"]] as const).map(([Icon, label, val]) => (
                  <div key={label} className="flex items-start gap-4">
                    <div className="w-10 h-10 rounded-xl bg-crimson-100 dark:bg-crimson-950/60 flex items-center justify-center flex-shrink-0">
                      <Icon className="w-5 h-5 text-crimson-600 dark:text-crimson-400" />
                    </div>
                    <div>
                      <p className="text-xs text-obsidian-500 dark:text-obsidian-400 mb-0.5">{label}</p>
                      <p className="text-sm font-medium text-obsidian-800 dark:text-obsidian-200">{val}</p>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>

            {/* Form or Admin Inbox */}
            <motion.div initial={{ opacity: 0, x: 40 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ duration: 0.6 }} className="lg:col-span-3">
              {isAdmin ? (
                /* Admin: show message inbox */
                <div className="bg-white dark:bg-obsidian-900 border border-obsidian-100 dark:border-obsidian-800 rounded-2xl p-8">
                  <div className="flex items-center gap-2 mb-6">
                    <Inbox className="w-5 h-5 text-crimson-500" />
                    <h2 className="font-bold text-obsidian-900 dark:text-white" style={{ fontFamily: "Syne,sans-serif" }}>Message Inbox</h2>
                    {unreadMessages > 0 && <span className="text-xs bg-crimson-600 text-white px-2 py-0.5 rounded-full font-semibold">{unreadMessages} new</span>}
                    <span className="text-xs text-obsidian-400 ml-auto">{messages.length} total</span>
                  </div>
                  {messages.length === 0 ? (
                    <div className="text-center py-12 text-obsidian-400">
                      <Inbox className="w-12 h-12 mx-auto mb-4 opacity-30" />
                      <p className="font-medium">No messages yet</p>
                    </div>
                  ) : (
                    <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
                      {messages.slice().reverse().map(msg => (
                        <motion.div key={msg.id} whileHover={{ scale: 1.01 }} onClick={() => { setViewMsg(msg.id); markMessageRead(msg.id); }}
                          className={`p-4 rounded-xl border cursor-pointer transition-all ${!msg.read ? "bg-crimson-50/50 dark:bg-crimson-950/20 border-crimson-100 dark:border-crimson-900" : "bg-obsidian-50 dark:bg-obsidian-800 border-obsidian-100 dark:border-obsidian-700"}`}>
                          <div className="flex items-center justify-between mb-1.5">
                            <div className="flex items-center gap-2">
                              <div className="w-7 h-7 rounded-full bg-gradient-to-br from-crimson-500 to-crimson-700 flex items-center justify-center text-white text-xs font-bold">
                                {msg.fromName.split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase()}
                              </div>
                              <span className="text-sm font-semibold text-obsidian-900 dark:text-white">{msg.fromName}</span>
                              {!msg.read && <span className="w-2 h-2 bg-crimson-500 rounded-full" />}
                            </div>
                            <span className="text-xs text-obsidian-400">{new Date(msg.createdAt).toLocaleDateString()}</span>
                          </div>
                          <p className="text-sm font-medium text-obsidian-800 dark:text-obsidian-200 mb-0.5">{msg.subject}</p>
                          <p className="text-xs text-obsidian-400 truncate">{msg.body}</p>
                          <p className="text-xs text-obsidian-300 dark:text-obsidian-600 mt-1">{msg.fromEmail}</p>
                        </motion.div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                /* User: send message form */
                <div className="bg-white dark:bg-obsidian-900 border border-obsidian-100 dark:border-obsidian-800 rounded-2xl p-8">
                  <AnimatePresence mode="wait">
                    {sent ? (
                      <motion.div key="success" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} className="text-center py-12">
                        <CheckCircle className="w-16 h-16 text-emerald-500 mx-auto mb-4" />
                        <h3 className="text-xl font-bold text-obsidian-900 dark:text-white mb-2" style={{ fontFamily: "Syne,sans-serif" }}>Message Sent!</h3>
                        <p className="text-obsidian-500 dark:text-obsidian-400 mb-6">Your message has been saved and a confirmation was sent to {user?.email}. We'll reply within 24 hours.</p>
                        <button onClick={() => setSent(false)} className="px-5 py-2.5 bg-crimson-600 hover:bg-crimson-700 text-white font-semibold rounded-xl text-sm transition-colors">Send Another</button>
                      </motion.div>
                    ) : (
                      <motion.div key="form" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                        <div className="flex items-center gap-2 mb-6">
                          <MessageSquare className="w-5 h-5 text-crimson-500" />
                          <h2 className="font-bold text-obsidian-900 dark:text-white" style={{ fontFamily: "Syne,sans-serif" }}>Send a Message</h2>
                        </div>
                        <div className="space-y-4">
                          <div>
                            <label className="block text-xs font-medium text-obsidian-700 dark:text-obsidian-300 mb-1.5">From</label>
                            <div className="px-4 py-2.5 rounded-xl bg-obsidian-50 dark:bg-obsidian-800 border border-obsidian-200 dark:border-obsidian-700 text-sm text-obsidian-600 dark:text-obsidian-400">
                              {user?.fullName} — {user?.email}
                            </div>
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-obsidian-700 dark:text-obsidian-300 mb-1.5">Subject *</label>
                            <input type="text" value={form.subject} onChange={e => setForm(f => ({ ...f, subject: e.target.value }))} placeholder="How can we help?" className="input-base" />
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-obsidian-700 dark:text-obsidian-300 mb-1.5">Message *</label>
                            <textarea rows={6} value={form.body} onChange={e => setForm(f => ({ ...f, body: e.target.value }))} placeholder="Write your message here..." className="input-base resize-none" />
                          </div>
                          <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} onClick={handleSubmit} disabled={!form.subject || !form.body}
                            className="w-full flex items-center justify-center gap-2.5 py-3.5 bg-crimson-600 hover:bg-crimson-700 disabled:opacity-50 text-white font-semibold rounded-xl transition-colors shadow-glow-red">
                            <Send className="w-4 h-4" /> Send Message
                          </motion.button>
                          <p className="text-xs text-obsidian-400 text-center">Message will be saved and a confirmation sent to {user?.email}</p>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}
            </motion.div>
          </div>
        </div>
      </div>

      {/* Message detail modal for admin */}
      <AnimatePresence>
        {viewMsg && selectedMsg && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setViewMsg(null)} />
            <motion.div initial={{ opacity: 0, scale: 0.92, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.92, y: 20 }} transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              className="relative bg-white dark:bg-obsidian-900 border border-obsidian-100 dark:border-obsidian-700 rounded-2xl shadow-2xl max-w-lg w-full z-10 p-6">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-crimson-500 to-crimson-700 flex items-center justify-center text-white font-bold">
                  {selectedMsg.fromName.split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <p className="font-semibold text-obsidian-900 dark:text-white">{selectedMsg.fromName}</p>
                  <p className="text-xs text-obsidian-500">{selectedMsg.fromEmail}</p>
                </div>
                <span className="ml-auto text-xs text-obsidian-400">{new Date(selectedMsg.createdAt).toLocaleString()}</span>
              </div>
              <h3 className="text-lg font-bold text-obsidian-900 dark:text-white mb-3" style={{ fontFamily: "Syne,sans-serif" }}>{selectedMsg.subject}</h3>
              <div className="bg-obsidian-50 dark:bg-obsidian-800 rounded-xl p-4 mb-5">
                <p className="text-sm text-obsidian-700 dark:text-obsidian-300 leading-relaxed whitespace-pre-wrap">{selectedMsg.body}</p>
              </div>
              <div className="flex gap-3">
                <a href={`mailto:${selectedMsg.fromEmail}?subject=Re: ${selectedMsg.subject}`}
                  className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-crimson-600 hover:bg-crimson-700 text-white font-semibold rounded-xl text-sm transition-colors">
                  <Mail className="w-4 h-4" /> Reply via Email
                </a>
                <button onClick={() => setViewMsg(null)} className="px-5 py-2.5 bg-obsidian-100 dark:bg-obsidian-800 text-obsidian-700 dark:text-obsidian-300 rounded-xl text-sm font-medium hover:bg-obsidian-200 dark:hover:bg-obsidian-700 transition-colors">Close</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </PageWrapper>
  );
}
