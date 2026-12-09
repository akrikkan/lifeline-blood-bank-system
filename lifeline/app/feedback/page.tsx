"use client";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Star, Send, CheckCircle, MessageSquare, ThumbsUp, Reply, Trash2, Pencil } from "lucide-react";
import PageWrapper from "@/components/PageWrapper";
import { useAuth } from "@/components/AuthContext";
import { useDB, FeedbackEntry } from "@/components/useDB";

const stagger = { animate: { transition: { staggerChildren: 0.09 } } };
const fadeUp  = {
  initial: { opacity: 0, y: 24 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] as const } },
};

const categories = [
  "General Feedback",
  "Blood Donation Experience",
  "Platform Usability",
  "Hospital Service",
  "Camp Experience",
  "Bug Report",
  "Feature Request",
];

// ─── FeedbackCard ─────────────────────────────────────────────────────────────
function FeedbackCard({
  fb,
  isAdmin,
  onReply,
  onDeleteReply,
}: {
  fb: FeedbackEntry;
  isAdmin: boolean;
  onReply: (id: string, text: string) => Promise<void>;
  onDeleteReply: (id: string) => Promise<void>;
}) {
  const [replying,  setReplying]  = useState(false);
  const [replyText, setReplyText] = useState("");
  const [loading,   setLoading]   = useState(false);
  const [error,     setError]     = useState("");

  const initials = fb.userName
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  async function submitReply() {
    if (!replyText.trim()) return;
    setLoading(true);
    setError("");
    try {
      await onReply(fb.id, replyText.trim());
      setReplying(false);
      setReplyText("");
    } catch (e: any) {
      setError(e?.message ?? "Failed to send reply. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete() {
    if (!confirm("Remove this reply?")) return;
    setLoading(true);
    setError("");
    try {
      await onDeleteReply(fb.id);
    } catch (e: any) {
      setError(e?.message ?? "Failed to delete reply.");
    } finally {
      setLoading(false);
    }
  }

  function openEdit() {
    setReplyText(fb.reply ?? "");
    setReplying(true);
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.4 }}
      className="bg-obsidian-50 dark:bg-obsidian-900 border border-obsidian-100 dark:border-obsidian-800 rounded-2xl p-5"
    >
      {/* Stars + category */}
      <div className="flex items-center gap-1 mb-2">
        {Array.from({ length: fb.rating }).map((_, j) => (
          <Star key={`f${j}`} className="w-4 h-4 text-amber-400 fill-amber-400" />
        ))}
        {Array.from({ length: 5 - fb.rating }).map((_, j) => (
          <Star key={`e${j}`} className="w-4 h-4 text-obsidian-300 dark:text-obsidian-600" />
        ))}
        {fb.category && (
          <span className="text-xs text-obsidian-400 ml-1">· {fb.category}</span>
        )}
      </div>

      {/* User message */}
      <p className="text-sm text-obsidian-700 dark:text-obsidian-300 leading-relaxed mb-3">
        {fb.message}
      </p>

      {/* Existing admin reply */}
      {fb.reply && (
        <div className="mb-3 pl-3 border-l-2 border-crimson-400 bg-crimson-50/50 dark:bg-crimson-950/20 rounded-r-lg p-3">
          <div className="flex items-center justify-between mb-1">
            <div className="flex items-center gap-1.5">
              <Reply className="w-3 h-3 text-crimson-500" />
              <p className="text-[10px] font-semibold text-crimson-500 uppercase tracking-wider">
                Response from LifeLine
              </p>
            </div>
            {isAdmin && (
              <div className="flex items-center gap-2">
                {fb.repliedAt && (
                  <span className="text-[10px] text-obsidian-400">
                    {new Date(fb.repliedAt).toLocaleDateString()}
                  </span>
                )}
                <button
                  onClick={openEdit}
                  disabled={loading}
                  className="text-obsidian-400 hover:text-crimson-500 disabled:opacity-40 transition-colors"
                  title="Edit reply"
                >
                  <Pencil className="w-3 h-3" />
                </button>
                <button
                  onClick={handleDelete}
                  disabled={loading}
                  className="text-obsidian-400 hover:text-red-500 disabled:opacity-40 transition-colors"
                  title="Delete reply"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            )}
          </div>
          <p className="text-sm text-obsidian-700 dark:text-obsidian-300 leading-relaxed">
            {fb.reply}
          </p>
        </div>
      )}

      {/* Error message */}
      {error && (
        <p className="text-xs text-red-500 mb-2">{error}</p>
      )}

      {/* Admin reply composer */}
      {isAdmin && (
        <AnimatePresence>
          {replying ? (
            <motion.div
              key="composer"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden"
            >
              <div className="pt-1 space-y-2">
                <textarea
                  rows={3}
                  autoFocus
                  value={replyText}
                  onChange={e => setReplyText(e.target.value)}
                  placeholder="Write your reply to this user…"
                  className="w-full px-3 py-2.5 rounded-lg border border-obsidian-200 dark:border-obsidian-600 bg-white dark:bg-obsidian-800 text-sm text-obsidian-900 dark:text-obsidian-100 focus:outline-none focus:ring-2 focus:ring-crimson-500 resize-none transition-all placeholder:text-obsidian-300 dark:placeholder:text-obsidian-600"
                />
                <div className="flex gap-2 items-center">
                  <motion.button
                    whileTap={{ scale: 0.97 }}
                    onClick={submitReply}
                    disabled={!replyText.trim() || loading}
                    className="flex items-center gap-1.5 px-4 py-2 bg-crimson-600 hover:bg-crimson-700 disabled:opacity-50 text-white text-xs font-semibold rounded-lg transition-colors"
                  >
                    <Send className="w-3 h-3" />
                    {loading ? "Sending…" : fb.reply ? "Update Reply" : "Send Reply"}
                  </motion.button>
                  <button
                    onClick={() => { setReplying(false); setReplyText(""); setError(""); }}
                    disabled={loading}
                    className="px-4 py-2 text-xs text-obsidian-500 dark:text-obsidian-400 bg-obsidian-100 dark:bg-obsidian-700 rounded-lg hover:bg-obsidian-200 dark:hover:bg-obsidian-600 disabled:opacity-50 transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </motion.div>
          ) : (
            !fb.reply && (
              <motion.button
                key="reply-btn"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                onClick={() => { setReplying(true); setError(""); }}
                className="flex items-center gap-1.5 text-xs text-crimson-600 dark:text-crimson-400 font-medium hover:underline mt-1"
              >
                <Reply className="w-3.5 h-3.5" />
                Reply
              </motion.button>
            )
          )}
        </AnimatePresence>
      )}

      {/* Author row */}
      <div className="flex items-center gap-3 mt-3">
        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-crimson-500 to-crimson-700 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
          {initials}
        </div>
        <div>
          <p className="text-sm font-semibold text-obsidian-900 dark:text-white">{fb.userName}</p>
          <p className="text-xs text-obsidian-400">
            {isAdmin ? fb.userEmail : new Date(fb.createdAt).toLocaleDateString()}
          </p>
        </div>
      </div>
    </motion.div>
  );
}

// ─── FeedbackPage ─────────────────────────────────────────────────────────────
export default function FeedbackPage() {
  const { user, isAdmin, sendNotificationToUser } = useAuth();
  const { feedbacks, addFeedback, replyToFeedback, deleteFeedbackReply } = useDB();

  const [rating,    setRating]    = useState(0);
  const [hover,     setHover]     = useState(0);
  const [category,  setCategory]  = useState("");
  const [message,   setMessage]   = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [submitErr, setSubmitErr] = useState("");

  async function handleSubmit() {
    if (!user || !message || rating === 0) return;
    setSubmitErr("");
    try {
      await addFeedback({
        userId:    user.id,
        userName:  user.fullName,
        userEmail: user.email,
        rating,
        category,
        message,
      });
      sendNotificationToUser(
        user.id,
        "Feedback Received ✓",
        `Thank you for your feedback! We've recorded your ${rating}-star review and will use it to improve LifeLine.`
      );
      setSubmitted(true);
      setRating(0);
      setCategory("");
      setMessage("");
    } catch (e: any) {
      setSubmitErr(e?.message ?? "Failed to submit. Please try again.");
    }
  }

  async function handleReply(id: string, text: string) {
    await replyToFeedback(id, text);
    const fb = feedbacks.find(f => f.id === id);
    if (fb) {
      sendNotificationToUser(
        fb.userId,
        "Admin replied to your feedback",
        `Your feedback received a response: "${text.slice(0, 80)}${text.length > 80 ? "…" : ""}"`
      );
    }
  }

  const ratingLabels = ["", "Poor", "Fair", "Good", "Great", "Excellent"];

  return (
    <PageWrapper>
      <div className="bg-white dark:bg-obsidian-950 min-h-screen">

        {/* ── Hero ── */}
        <div className="bg-gradient-to-br from-obsidian-950 to-obsidian-900 py-14 relative overflow-hidden">
          <div className="absolute top-0 right-1/3 w-72 h-72 bg-purple-600/8 rounded-full blur-[80px]" />
          <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <motion.div variants={stagger} initial="initial" animate="animate">
              <motion.p variants={fadeUp} className="text-xs font-semibold text-purple-400 uppercase tracking-widest mb-3">
                Community Voice
              </motion.p>
              <motion.h1 variants={fadeUp} className="text-4xl font-bold text-white mb-2" style={{ fontFamily: "Syne,sans-serif" }}>
                Share Your Feedback
              </motion.h1>
              <motion.p variants={fadeUp} className="text-obsidian-300">
                Help us improve LifeLine. Every piece of feedback is stored and reviewed.
              </motion.p>
            </motion.div>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="grid lg:grid-cols-5 gap-12">

            {/* ── Feedback form ── */}
            <div className="lg:col-span-3">
              <motion.div
                initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}
                className="bg-white dark:bg-obsidian-900 border border-obsidian-100 dark:border-obsidian-800 rounded-2xl p-8"
              >
                <AnimatePresence mode="wait">
                  {submitted ? (
                    <motion.div
                      key="success"
                      initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}
                      className="text-center py-12"
                    >
                      <CheckCircle className="w-16 h-16 text-emerald-500 mx-auto mb-4" />
                      <h3 className="text-xl font-bold text-obsidian-900 dark:text-white mb-2" style={{ fontFamily: "Syne,sans-serif" }}>
                        Thank You!
                      </h3>
                      <p className="text-obsidian-500 dark:text-obsidian-400 mb-6">
                        Your feedback has been saved and a confirmation was sent to your email.
                      </p>
                      <button
                        onClick={() => setSubmitted(false)}
                        className="px-5 py-2.5 bg-crimson-600 hover:bg-crimson-700 text-white font-semibold rounded-xl text-sm transition-colors"
                      >
                        Submit More
                      </button>
                    </motion.div>
                  ) : (
                    <motion.div key="form" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                      <div className="flex items-center gap-2 mb-6">
                        <MessageSquare className="w-5 h-5 text-crimson-500" />
                        <h2 className="font-bold text-obsidian-900 dark:text-white" style={{ fontFamily: "Syne,sans-serif" }}>
                          Your Feedback
                        </h2>
                      </div>

                      <div className="space-y-5">
                        {/* Rating */}
                        <div>
                          <label className="block text-xs font-medium text-obsidian-700 dark:text-obsidian-300 mb-2">
                            Overall Rating *
                          </label>
                          <div className="flex items-center gap-2">
                            {[1, 2, 3, 4, 5].map((star) => (
                              <motion.button
                                key={star}
                                whileHover={{ scale: 1.2 }} whileTap={{ scale: 0.9 }}
                                onClick={() => setRating(star)}
                                onMouseEnter={() => setHover(star)}
                                onMouseLeave={() => setHover(0)}
                              >
                                <Star className={`w-8 h-8 transition-colors ${(hover || rating) >= star ? "text-amber-400 fill-amber-400" : "text-obsidian-300 dark:text-obsidian-600"}`} />
                              </motion.button>
                            ))}
                            {rating > 0 && (
                              <span className="text-sm text-obsidian-500 ml-2">{ratingLabels[rating]}</span>
                            )}
                          </div>
                        </div>

                        {/* Category */}
                        <div>
                          <label className="block text-xs font-medium text-obsidian-700 dark:text-obsidian-300 mb-1.5">
                            Category
                          </label>
                          <select
                            value={category}
                            onChange={e => setCategory(e.target.value)}
                            className="input-base"
                          >
                            <option value="">Select a category</option>
                            {categories.map(c => <option key={c}>{c}</option>)}
                          </select>
                        </div>

                        {/* Message */}
                        <div>
                          <label className="block text-xs font-medium text-obsidian-700 dark:text-obsidian-300 mb-1.5">
                            Your Feedback *
                          </label>
                          <textarea
                            rows={5}
                            value={message}
                            onChange={e => setMessage(e.target.value)}
                            placeholder="Tell us about your experience…"
                            className="input-base resize-none"
                          />
                        </div>

                        {/* Submit error */}
                        {submitErr && (
                          <p className="text-xs text-red-500">{submitErr}</p>
                        )}

                        {/* Submit */}
                        <motion.button
                          whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
                          onClick={handleSubmit}
                          disabled={!rating || !message}
                          className="w-full flex items-center justify-center gap-2.5 py-3.5 bg-crimson-600 hover:bg-crimson-700 disabled:opacity-50 text-white font-semibold rounded-xl transition-colors shadow-glow-red"
                        >
                          <Send className="w-4 h-4" /> Submit Feedback
                        </motion.button>

                        <p className="text-xs text-obsidian-400 text-center">
                          Your feedback is saved and a confirmation will be sent to {user?.email}
                        </p>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            </div>

            {/* ── Reviews panel ── */}
            <div className="lg:col-span-2 space-y-4">
              <motion.div
                initial={{ opacity: 0, x: 40 }} whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }} transition={{ duration: 0.6 }}
              >
                <div className="flex items-center gap-2 mb-4">
                  <ThumbsUp className="w-5 h-5 text-crimson-500" />
                  <h2 className="font-bold text-obsidian-900 dark:text-white" style={{ fontFamily: "Syne,sans-serif" }}>
                    {isAdmin ? "All Feedback" : "Recent Feedback"}
                  </h2>
                  {isAdmin && (
                    <span className="text-xs text-obsidian-400">({feedbacks.length} total)</span>
                  )}
                </div>

                {feedbacks.length === 0 ? (
                  <div className="bg-obsidian-50 dark:bg-obsidian-900 border border-obsidian-100 dark:border-obsidian-800 rounded-2xl p-8 text-center text-obsidian-400">
                    <Star className="w-10 h-10 mx-auto mb-3 opacity-30" />
                    <p className="text-sm">No feedback yet. Be the first!</p>
                  </div>
                ) : (
                  <div className="space-y-4 max-h-[680px] overflow-y-auto pr-1">
                    {feedbacks.slice().reverse().map((fb) => (
                      <FeedbackCard
                        key={fb.id}
                        fb={fb}
                        isAdmin={isAdmin}
                        onReply={handleReply}
                        onDeleteReply={deleteFeedbackReply}
                      />
                    ))}
                  </div>
                )}
              </motion.div>
            </div>

          </div>
        </div>
      </div>
    </PageWrapper>
  );
}