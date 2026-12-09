"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Mail, Phone, MapPin, Send, CheckCircle, Clock, MessageSquare, Inbox, X, RefreshCw } from "lucide-react";
import PageWrapper from "@/components/PageWrapper";
import { ApiError, Conversation, Message, useAuth } from "@/components/AuthContext";
import AdminMessageInbox from "@/components/AdminMessageInbox";
import {
  clearPendingLegacyReply,
  getPendingLegacyReply,
  savePendingLegacyReply,
} from "@/components/legacyReplyDrafts";

const stagger = { animate: { transition: { staggerChildren: 0.09 } } };
const fadeUp = { initial: { opacity: 0, y: 24 }, animate: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] as const } } };

function newRequestKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function messagePreview(conversation: Conversation): string {
  return conversation.lastMessage?.body ?? "No messages yet";
}

function formatMessageDate(value?: string | null): string {
  return value ? new Date(value).toLocaleString() : "";
}

function legacyRequestError(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    if (error.status === 401) return "Your session has expired. Sign in again to continue.";
    if (error.status === 403) return "You do not have permission to access this thread.";
    if (error.status === 404) return "This message thread is unavailable.";
    if (error.status === 409) return "This reply conflicts with an earlier submission. Edit it and try again.";
  }
  if (error instanceof TypeError) return "Network error. Check your connection and try again.";
  return error instanceof Error ? error.message : fallback;
}

export default function ContactPage() {
  const {
    user, isAdmin, sendMessage, unreadMessages,
    conversations, conversationMessages, loadConversations, loadConversationMessages,
    sendConversationMessage, markConversationRead,
    legacyMessages, legacyThreadMessages, loadLegacyMessages, loadLegacyThread,
    replyToLegacyThread, markLegacyThreadRead,
  } = useAuth();
  const [sent, setSent] = useState(false);
  const [form, setForm] = useState({ subject: "", body: "" });
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [conversationsLoading, setConversationsLoading] = useState(true);
  const [conversationsError, setConversationsError] = useState("");
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [requestedConversationId, setRequestedConversationId] = useState<string | null>(null);
  const [threadLoading, setThreadLoading] = useState(false);
  const [threadLoaded, setThreadLoaded] = useState(false);
  const [threadError, setThreadError] = useState("");
  const [replyBody, setReplyBody] = useState("");
  const [replySending, setReplySending] = useState(false);
  const [replyError, setReplyError] = useState("");
  const initialLoadRef = useRef(false);
  const [legacyLoading, setLegacyLoading] = useState(true);
  const [legacyError, setLegacyError] = useState("");
  const [activeLegacyRootId, setActiveLegacyRootId] = useState<string | null>(null);
  const [legacyThreadLoading, setLegacyThreadLoading] = useState(false);
  const [legacyThreadLoaded, setLegacyThreadLoaded] = useState(false);
  const [legacyThreadError, setLegacyThreadError] = useState("");
  const [legacyReply, setLegacyReply] = useState("");
  const [legacyReplySending, setLegacyReplySending] = useState(false);
  const [legacyReplyError, setLegacyReplyError] = useState("");
  const initialLegacyLoadRef = useRef(false);
  const formRequestKeyRef = useRef<string | null>(null);
  const replyRequestKeyRef = useRef<string | null>(null);
  const activeLegacyRootIdRef = useRef<string | null>(null);
  const legacyReplyScope = user ? `${user.role}:${user.id}` : "unauthenticated";

  const refreshConversations = useCallback(async () => {
    if (!initialLoadRef.current) setConversationsLoading(true);
    try {
      await loadConversations();
      setConversationsError("");
    } catch (error) {
      setConversationsError(error instanceof Error ? error.message : "Unable to load conversations.");
    } finally {
      initialLoadRef.current = true;
      setConversationsLoading(false);
    }
  }, [loadConversations]);

  const refreshLegacyMessages = useCallback(async () => {
    if (!initialLegacyLoadRef.current) setLegacyLoading(true);
    try {
      await loadLegacyMessages();
      setLegacyError("");
    } catch (error) {
      setLegacyError(legacyRequestError(error, "Unable to load legacy messages."));
    } finally {
      initialLegacyLoadRef.current = true;
      setLegacyLoading(false);
    }
  }, [loadLegacyMessages]);

  useEffect(() => {
    if (isAdmin) return;
    const initialTimer = setTimeout(() => { void refreshConversations(); }, 0);
    const initialLegacyTimer = setTimeout(() => { void refreshLegacyMessages(); }, 0);
    const timer = setInterval(() => {
      if (activeConversationId) {
        loadConversationMessages(activeConversationId).catch(error => {
          setThreadError(error instanceof Error ? error.message : "Unable to refresh this conversation.");
        });
      }
      if (activeLegacyRootId) {
        loadLegacyThread(activeLegacyRootId)
          .then(thread => {
            if (thread.some(message =>
              message.legacyThreadId === activeLegacyRootId &&
              message.senderRole === "admin" &&
              !message.read
            )) {
              return markLegacyThreadRead(activeLegacyRootId);
            }
          })
          .catch(error => setLegacyThreadError(legacyRequestError(error, "Unable to refresh this thread.")));
      }
    }, 20_000);
    return () => {
      clearTimeout(initialTimer);
      clearTimeout(initialLegacyTimer);
      clearInterval(timer);
    };
  }, [
    isAdmin,
    refreshConversations,
    refreshLegacyMessages,
    activeConversationId,
    activeLegacyRootId,
    loadConversationMessages,
    loadLegacyThread,
    markLegacyThreadRead,
  ]);

  useEffect(() => {
    const conversationId = new URLSearchParams(window.location.search).get("conversationId");
    const initialTimer = conversationId
      ? setTimeout(() => setRequestedConversationId(conversationId), 0)
      : null;
    const handleOpenConversation = (event: Event) => {
      const requestedId = (event as CustomEvent<string>).detail;
      if (requestedId) setRequestedConversationId(requestedId);
    };
    window.addEventListener("lifeline:open-conversation", handleOpenConversation);
    return () => {
      if (initialTimer) clearTimeout(initialTimer);
      window.removeEventListener("lifeline:open-conversation", handleOpenConversation);
    };
  }, []);

  async function handleSubmit() {
    const subject = form.subject.trim();
    const body = form.body.trim();
    if (submitting || !subject || !body) return;
    setSubmitting(true);
    setFormError("");
    const requestKey = formRequestKeyRef.current ?? newRequestKey();
    formRequestKeyRef.current = requestKey;
    try {
      await sendMessage(subject, body, requestKey);
      formRequestKeyRef.current = null;
      setSent(true);
      setForm({ subject: "", body: "" });
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Unable to send your message. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  const openConversation = useCallback(async (conversationId: string) => {
    setActiveConversationId(conversationId);
    setThreadLoading(true);
    setThreadLoaded(false);
    setThreadError("");
    setReplyError("");
    setReplyBody("");
    replyRequestKeyRef.current = null;
    try {
      await loadConversationMessages(conversationId);
      setThreadLoaded(true);
    } catch (error) {
      setThreadError(error instanceof Error ? error.message : "Unable to load this conversation.");
    }
    try {
      await markConversationRead(conversationId);
    } catch (error) {
      setThreadError(error instanceof Error ? error.message : "Unable to update read status.");
    } finally {
      setThreadLoading(false);
    }
  }, [loadConversationMessages, markConversationRead]);

  const openLegacyThread = useCallback(async (rootId: string) => {
    activeLegacyRootIdRef.current = rootId;
    setActiveLegacyRootId(rootId);
    setLegacyThreadLoading(true);
    setLegacyThreadLoaded(false);
    setLegacyThreadError("");
    setLegacyReplyError("");
    setLegacyReply(getPendingLegacyReply(legacyReplyScope, rootId)?.body ?? "");
    try {
      await loadLegacyThread(rootId);
      setLegacyThreadLoaded(true);
      await markLegacyThreadRead(rootId);
    } catch (error) {
      setLegacyThreadError(legacyRequestError(error, "Unable to load this message thread."));
    } finally {
      setLegacyThreadLoading(false);
    }
  }, [legacyReplyScope, loadLegacyThread, markLegacyThreadRead]);

  async function handleLegacyReply() {
    const body = legacyReply.trim();
    const rootId = activeLegacyRootId;
    if (!rootId || !body || legacyReplySending || !legacyThreadLoaded) return;
    setLegacyReplySending(true);
    setLegacyReplyError("");
    const savedSubmission = getPendingLegacyReply(legacyReplyScope, rootId);
    const submission = savedSubmission?.body === legacyReply
      ? savedSubmission
      : savePendingLegacyReply(legacyReplyScope, rootId, legacyReply);
    try {
      await replyToLegacyThread(rootId, body, submission.key);
      clearPendingLegacyReply(legacyReplyScope, rootId, submission);
      if (activeLegacyRootIdRef.current === rootId) setLegacyReply("");
      try {
        await loadLegacyThread(rootId);
        setLegacyThreadError("");
      } catch (error) {
        setLegacyReplyError(`Your reply was sent, but the thread could not refresh. ${legacyRequestError(error, "Try refreshing the thread.")}`);
      }
      void refreshLegacyMessages();
    } catch (error) {
      setLegacyReplyError(legacyRequestError(error, "Unable to send your reply."));
    } finally {
      setLegacyReplySending(false);
    }
  }

  useEffect(() => {
    if (isAdmin || !requestedConversationId || !initialLoadRef.current) return;
    const timer = setTimeout(() => {
      if (!conversations.some(conversation => conversation.id === requestedConversationId)) {
        setConversationsError("Conversation not found or unavailable.");
        setRequestedConversationId(null);
        return;
      }
      void openConversation(requestedConversationId);
      setRequestedConversationId(null);
      const url = new URL(window.location.href);
      url.searchParams.delete("conversationId");
      window.history.replaceState(null, "", url.toString());
    }, 0);
    return () => clearTimeout(timer);
  }, [isAdmin, requestedConversationId, conversations, openConversation]);

  async function handleReply() {
    const body = replyBody.trim();
    if (!activeConversationId || !body || replySending) return;
    setReplySending(true);
    setReplyError("");
    const requestKey = replyRequestKeyRef.current ?? newRequestKey();
    replyRequestKeyRef.current = requestKey;
    try {
      await sendConversationMessage(activeConversationId, body, requestKey);
      replyRequestKeyRef.current = null;
      setReplyBody("");
    } catch (error) {
      setReplyError(error instanceof Error ? error.message : "Unable to send your reply. Please try again.");
    } finally {
      setReplySending(false);
    }
  }

  const activeConversation = conversations.find(conversation => conversation.id === activeConversationId) ?? null;
  const activeLegacyRoot = legacyMessages.find(message => message.id === activeLegacyRootId) ?? null;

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
              <motion.p variants={fadeUp} className="text-obsidian-300">Have a question or need help? We&apos;re here to assist donors, hospitals, and partners.</motion.p>
            </motion.div>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="grid lg:grid-cols-5 gap-12">
            {/* Info */}
            <motion.div initial={{ opacity: 0, x: -40 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ duration: 0.6 }} className="lg:col-span-2 space-y-6">
              <div>
                <h2 className="text-2xl font-bold text-obsidian-900 dark:text-white mb-4" style={{ fontFamily: "Syne,sans-serif" }}>Let&apos;s Talk</h2>
                <p className="text-obsidian-600 dark:text-obsidian-300 leading-relaxed">Whether you&apos;re a donor, hospital administrator, or volunteer — reach out and our team will respond within 24 hours.</p>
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
                <AdminMessageInbox />
              ) : (
                /* User: send message form */
                <>
                  <div className="bg-white dark:bg-obsidian-900 border border-obsidian-100 dark:border-obsidian-800 rounded-2xl p-8">
                    <AnimatePresence mode="wait">
                      {sent ? (
                        <motion.div key="success" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} className="text-center py-12">
                          <CheckCircle className="w-16 h-16 text-emerald-500 mx-auto mb-4" />
                          <h3 className="text-xl font-bold text-obsidian-900 dark:text-white mb-2" style={{ fontFamily: "Syne,sans-serif" }}>Message Sent!</h3>
                          <p className="text-obsidian-500 dark:text-obsidian-400 mb-6">Your message has been saved. You can follow replies in your conversations below.</p>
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
                              <input type="text" value={form.subject} disabled={submitting} onChange={e => { formRequestKeyRef.current = null; setForm(f => ({ ...f, subject: e.target.value })); }} placeholder="How can we help?" className="input-base" />
                            </div>
                            <div>
                              <label className="block text-xs font-medium text-obsidian-700 dark:text-obsidian-300 mb-1.5">Message *</label>
                              <textarea rows={6} value={form.body} disabled={submitting} onChange={e => { formRequestKeyRef.current = null; setForm(f => ({ ...f, body: e.target.value })); }} placeholder="Write your message here..." className="input-base resize-none" />
                            </div>
                            {formError && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{formError}</p>}
                            <motion.button whileHover={{ scale: submitting ? 1 : 1.02 }} whileTap={{ scale: submitting ? 1 : 0.98 }} onClick={handleSubmit} disabled={submitting || !form.subject.trim() || !form.body.trim()}
                              className="w-full flex items-center justify-center gap-2.5 py-3.5 bg-crimson-600 hover:bg-crimson-700 disabled:opacity-50 text-white font-semibold rounded-xl transition-colors shadow-glow-red">
                              <Send className="w-4 h-4" /> {submitting ? "Sending..." : "Send Message"}
                            </motion.button>
                            <p className="text-xs text-obsidian-400 text-center">Replies will appear in your conversations and notifications.</p>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  <div className="mt-6 bg-white dark:bg-obsidian-900 border border-obsidian-100 dark:border-obsidian-800 rounded-2xl p-6 sm:p-8">
                    <div className="flex items-center gap-2 mb-5">
                      <Inbox className="w-5 h-5 text-crimson-500" />
                      <h2 className="font-bold text-obsidian-900 dark:text-white" style={{ fontFamily: "Syne,sans-serif" }}>Your Conversations</h2>
                      {unreadMessages > 0 && <span className="text-xs bg-crimson-600 text-white px-2 py-0.5 rounded-full font-semibold">{unreadMessages} unread</span>}
                      <button type="button" onClick={() => void refreshConversations()} aria-label="Refresh conversations" className="ml-auto p-2 rounded-lg text-obsidian-400 hover:text-crimson-600 hover:bg-obsidian-50 dark:hover:bg-obsidian-800 transition-colors">
                        <RefreshCw className="w-4 h-4" />
                      </button>
                    </div>
                    {conversationsLoading ? (
                      <p className="py-8 text-center text-sm text-obsidian-400">Loading conversations...</p>
                    ) : conversationsError ? (
                      <div className="py-6 text-center">
                        <p role="alert" className="text-sm text-red-600 dark:text-red-400 mb-3">{conversationsError}</p>
                        <button type="button" onClick={() => void refreshConversations()} className="text-sm text-crimson-600 dark:text-crimson-400 font-semibold hover:underline">Try again</button>
                      </div>
                    ) : conversations.length === 0 ? (
                      <div className="py-8 text-center text-obsidian-400">
                        <MessageSquare className="w-10 h-10 mx-auto mb-3 opacity-30" />
                        <p className="text-sm">You don&apos;t have any conversations yet.</p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {conversations.map(conversation => {
                          const latest = conversation.lastMessage;
                          const hasUnreadReply = latest?.senderRole === "admin" && !latest.read;
                          return (
                            <button key={conversation.id} type="button" onClick={() => void openConversation(conversation.id)}
                              className="w-full text-left p-4 rounded-xl border border-obsidian-100 dark:border-obsidian-700 bg-obsidian-50/70 dark:bg-obsidian-800/60 hover:border-crimson-300 dark:hover:border-crimson-800 transition-colors">
                              <div className="flex items-start gap-3">
                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-2 mb-1">
                                    <span className="text-sm font-semibold text-obsidian-900 dark:text-white">{conversation.subject}</span>
                                    {hasUnreadReply && <span className="text-[10px] bg-crimson-600 text-white px-2 py-0.5 rounded-full font-semibold">New reply</span>}
                                    {conversation.status === "closed" && <span className="text-[10px] bg-obsidian-200 dark:bg-obsidian-700 text-obsidian-600 dark:text-obsidian-300 px-2 py-0.5 rounded-full">Closed</span>}
                                  </div>
                                  <p className="text-xs text-obsidian-500 dark:text-obsidian-400 line-clamp-2">{messagePreview(conversation)}</p>
                                </div>
                                <span className="text-[10px] text-obsidian-400 whitespace-nowrap">{formatMessageDate(conversation.lastMessageAt)}</span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    <div className="mt-6 border-t border-obsidian-100 dark:border-obsidian-700 pt-5">
                      <div className="flex items-center justify-between gap-3 mb-4">
                        <div>
                          <h3 className="text-sm font-bold text-obsidian-900 dark:text-white">Legacy contact messages</h3>
                          <p className="mt-1 text-xs text-obsidian-400">Older contact requests and their replies stay in their original thread.</p>
                        </div>
                        <button type="button" onClick={() => void refreshLegacyMessages()} aria-label="Refresh legacy messages"
                          className="p-2 rounded-lg text-obsidian-400 hover:text-crimson-600 hover:bg-obsidian-50 dark:hover:bg-obsidian-800 transition-colors">
                          <RefreshCw className="w-4 h-4" />
                        </button>
                      </div>
                      {legacyLoading ? (
                        <p className="py-6 text-center text-sm text-obsidian-400">Loading legacy messages...</p>
                      ) : legacyError ? (
                        <div className="py-5 text-center">
                          <p role="alert" className="text-sm text-red-600 dark:text-red-400 mb-3">{legacyError}</p>
                          <button type="button" onClick={() => void refreshLegacyMessages()} className="text-sm text-crimson-600 dark:text-crimson-400 font-semibold hover:underline">Try again</button>
                        </div>
                      ) : legacyMessages.length === 0 ? (
                        <p className="py-6 text-center text-sm text-obsidian-400">No legacy contact messages.</p>
                      ) : (
                        <div className="space-y-3">
                          {legacyMessages.map(message => (
                            <button key={message.id} type="button" onClick={() => void openLegacyThread(message.id)}
                              className="w-full text-left p-4 rounded-xl border border-obsidian-100 dark:border-obsidian-700 bg-obsidian-50/70 dark:bg-obsidian-800/60 hover:border-crimson-300 dark:hover:border-crimson-800 transition-colors">
                              <div className="flex items-start justify-between gap-3">
                                <span className="text-sm font-semibold text-obsidian-900 dark:text-white break-words">{message.subject}</span>
                                <span className={`flex-shrink-0 text-[10px] px-2 py-0.5 rounded-full ${
                                  message.read
                                    ? "bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400"
                                    : "bg-obsidian-200 dark:bg-obsidian-700 text-obsidian-600 dark:text-obsidian-300"
                                }`}>{message.read ? "Seen" : "Sent"}</span>
                              </div>
                              <p className="mt-1 text-xs text-obsidian-500 dark:text-obsidian-400 line-clamp-2">{message.body}</p>
                              <span className="block mt-2 text-[10px] text-obsidian-400">{formatMessageDate(message.createdAt)}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </>
              )}
            </motion.div>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {!isAdmin && activeConversationId && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6">
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setActiveConversationId(null)} />
            <motion.div role="dialog" aria-modal="true" aria-labelledby="conversation-title" initial={{ opacity: 0, scale: 0.96, y: 16 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96, y: 16 }}
              className="relative z-10 flex w-full max-w-2xl max-h-[90vh] flex-col overflow-hidden rounded-2xl border border-obsidian-100 dark:border-obsidian-700 bg-white dark:bg-obsidian-900 shadow-2xl">
              <div className="flex items-start gap-3 border-b border-obsidian-100 dark:border-obsidian-800 p-5 sm:p-6">
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-crimson-600 dark:text-crimson-400 font-semibold uppercase tracking-wide mb-1">Conversation</p>
                  <h2 id="conversation-title" className="text-lg font-bold text-obsidian-900 dark:text-white break-words" style={{ fontFamily: "Syne,sans-serif" }}>
                    {activeConversation?.subject ?? "Conversation"}
                  </h2>
                  {activeConversation?.status === "closed" && <span className="inline-block mt-2 text-[10px] bg-obsidian-200 dark:bg-obsidian-700 text-obsidian-600 dark:text-obsidian-300 px-2 py-0.5 rounded-full">Closed</span>}
                </div>
                <button type="button" onClick={() => setActiveConversationId(null)} aria-label="Close conversation" className="p-2 rounded-lg text-obsidian-400 hover:text-obsidian-800 dark:hover:text-white hover:bg-obsidian-100 dark:hover:bg-obsidian-800">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 min-h-[220px]">
                {threadLoading ? (
                  <p className="py-12 text-center text-sm text-obsidian-400">Loading conversation...</p>
                ) : !threadLoaded ? (
                  <p role="alert" className="py-12 text-center text-sm text-red-600 dark:text-red-400">{threadError || "Unable to load this conversation."}</p>
                ) : conversationMessages.length === 0 ? (
                  <div className="py-12 text-center text-sm text-obsidian-400">No messages in this conversation yet.</div>
                ) : conversationMessages.map(message => {
                  const isOwnMessage = message.senderRole === user?.role;
                  return (
                    <div key={message.id} className={`flex ${isOwnMessage ? "justify-end" : "justify-start"}`}>
                      <div className={`max-w-[88%] sm:max-w-[78%] rounded-2xl px-4 py-3 ${isOwnMessage ? "bg-crimson-600 text-white rounded-br-md" : "bg-obsidian-100 dark:bg-obsidian-800 text-obsidian-800 dark:text-obsidian-100 rounded-bl-md"}`}>
                        <p className={`text-[10px] font-semibold mb-1 ${isOwnMessage ? "text-white/75" : "text-crimson-600 dark:text-crimson-400"}`}>
                          {isOwnMessage ? "You" : "LifeLine Support"}
                        </p>
                        <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">{message.body}</p>
                        <div className={`flex items-center justify-end gap-2 mt-2 text-[10px] ${isOwnMessage ? "text-white/70" : "text-obsidian-400"}`}>
                          <span>{formatMessageDate(message.createdAt)}</span>
                          <span>{isOwnMessage ? (message.read ? "Read" : "Sent") : (message.read ? "Read" : "Unread")}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
                {threadError && threadLoaded && <p role="alert" className="text-sm text-red-600 dark:text-red-400 text-center">{threadError}</p>}
              </div>

              <div className="border-t border-obsidian-100 dark:border-obsidian-800 p-4 sm:p-5">
                <label htmlFor="conversation-reply" className="sr-only">Reply to conversation</label>
                <textarea id="conversation-reply" rows={3} value={replyBody} disabled={replySending}
                  onChange={event => { replyRequestKeyRef.current = null; setReplyBody(event.target.value); setReplyError(""); }}
                  placeholder="Write a reply..." className="input-base resize-none" />
                {replyError && <p role="alert" className="mt-2 text-sm text-red-600 dark:text-red-400">{replyError}</p>}
                <div className="flex justify-end mt-3">
                  <button type="button" onClick={() => void handleReply()} disabled={replySending || !replyBody.trim()}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-crimson-600 hover:bg-crimson-700 disabled:opacity-50 text-white font-semibold rounded-xl text-sm transition-colors">
                    <Send className="w-4 h-4" /> {replySending ? "Sending..." : "Send Reply"}
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {!isAdmin && activeLegacyRootId && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6">
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => { activeLegacyRootIdRef.current = null; setActiveLegacyRootId(null); }} />
            <motion.div role="dialog" aria-modal="true" aria-labelledby="legacy-thread-title" initial={{ opacity: 0, scale: 0.96, y: 16 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96, y: 16 }}
              className="relative z-10 flex w-full max-w-2xl max-h-[90vh] flex-col overflow-hidden rounded-2xl border border-obsidian-100 dark:border-obsidian-700 bg-white dark:bg-obsidian-900 shadow-2xl">
              <div className="flex items-start gap-3 border-b border-obsidian-100 dark:border-obsidian-800 p-5 sm:p-6">
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-crimson-600 dark:text-crimson-400 font-semibold uppercase tracking-wide mb-1">Legacy message thread</p>
                  <h2 id="legacy-thread-title" className="text-lg font-bold text-obsidian-900 dark:text-white break-words" style={{ fontFamily: "Syne,sans-serif" }}>
                    {activeLegacyRoot?.subject ?? "Contact message"}
                  </h2>
                </div>
                <button type="button" onClick={() => { activeLegacyRootIdRef.current = null; setActiveLegacyRootId(null); }} aria-label="Close legacy message thread" className="p-2 rounded-lg text-obsidian-400 hover:text-obsidian-800 dark:hover:text-white hover:bg-obsidian-100 dark:hover:bg-obsidian-800">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 min-h-[220px]">
                {legacyThreadLoading ? (
                  <p className="py-12 text-center text-sm text-obsidian-400">Loading message thread...</p>
                ) : !legacyThreadLoaded ? (
                  <div className="py-10 text-center">
                    <p role="alert" className="text-sm text-red-600 dark:text-red-400 mb-3">{legacyThreadError || "Unable to load this message thread."}</p>
                    <button type="button" onClick={() => void openLegacyThread(activeLegacyRootId)} className="text-sm text-crimson-600 dark:text-crimson-400 font-semibold hover:underline">Try again</button>
                  </div>
                ) : legacyThreadMessages.length === 0 ? (
                  <p className="py-12 text-center text-sm text-obsidian-400">No messages in this thread yet.</p>
                ) : legacyThreadMessages.map((message: Message) => {
                  const isOwnMessage = message.senderRole === user?.role;
                  return (
                    <div key={message.id} className={`flex ${isOwnMessage ? "justify-end" : "justify-start"}`}>
                      <div className={`max-w-[88%] sm:max-w-[78%] rounded-2xl px-4 py-3 ${isOwnMessage ? "bg-crimson-600 text-white rounded-br-md" : "bg-obsidian-100 dark:bg-obsidian-800 text-obsidian-800 dark:text-obsidian-100 rounded-bl-md"}`}>
                        <p className={`text-[10px] font-semibold mb-1 ${isOwnMessage ? "text-white/75" : "text-crimson-600 dark:text-crimson-400"}`}>
                          {isOwnMessage ? "You" : "LifeLine Support"}
                        </p>
                        <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">{message.body}</p>
                        <div className={`flex items-center justify-end gap-2 mt-2 text-[10px] ${isOwnMessage ? "text-white/70" : "text-obsidian-400"}`}>
                          <span>{formatMessageDate(message.createdAt)}</span>
                          <span>{isOwnMessage ? (message.read ? "Read" : "Sent") : (message.read ? "Read" : "Unread")}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
                {legacyThreadError && legacyThreadLoaded && <p role="alert" className="text-sm text-red-600 dark:text-red-400 text-center">{legacyThreadError}</p>}
              </div>

              <div className="border-t border-obsidian-100 dark:border-obsidian-800 p-4 sm:p-5">
                <label htmlFor="legacy-conversation-reply" className="sr-only">Reply to legacy message</label>
                <textarea id="legacy-conversation-reply" rows={3} maxLength={5000} value={legacyReply}
                  disabled={legacyReplySending || !legacyThreadLoaded}
                  onChange={event => {
                    const draft = event.target.value;
                    if (activeLegacyRootId) {
                      savePendingLegacyReply(legacyReplyScope, activeLegacyRootId, draft);
                    }
                    setLegacyReply(draft);
                    setLegacyReplyError("");
                  }}
                  placeholder="Write a reply..." className="input-base resize-none disabled:opacity-60" />
                {legacyReplyError && <p role="alert" className="mt-2 text-sm text-red-600 dark:text-red-400">{legacyReplyError}</p>}
                <div className="flex justify-end mt-3">
                  <button type="button" onClick={() => void handleLegacyReply()} disabled={legacyReplySending || !legacyReply.trim() || !legacyThreadLoaded}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-crimson-600 hover:bg-crimson-700 disabled:opacity-50 text-white font-semibold rounded-xl text-sm transition-colors">
                    <Send className="w-4 h-4" /> {legacyReplySending ? "Sending..." : "Send Reply"}
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </PageWrapper>
  );
}
