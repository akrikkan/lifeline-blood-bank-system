"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Inbox, MessageSquare, RefreshCw, Send, X } from "lucide-react";
import { ApiError, Conversation, Message, useAuth } from "@/components/AuthContext";
import {
  clearPendingLegacyReply,
  getPendingLegacyReply,
  savePendingLegacyReply,
} from "@/components/legacyReplyDrafts";

function conversationUser(conversation: Conversation): { name: string; email: string } {
  if (!conversation.userId || typeof conversation.userId === "string") {
    return { name: "LifeLine user", email: "" };
  }
  return {
    name: conversation.userId.fullName || "LifeLine user",
    email: conversation.userId.email || "",
  };
}

function previewText(conversation: Conversation): string {
  return conversation.lastMessage?.body ?? "No messages yet";
}

function formatDate(value?: string | null): string {
  return value ? new Date(value).toLocaleString() : "";
}

function requestKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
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

export default function AdminMessageInbox() {
  const {
    conversations,
    conversationMessages,
    legacyMessages,
    legacyThreadMessages,
    user,
    unreadMessages,
    loadConversations,
    loadConversationMessages,
    sendConversationMessage,
    markConversationRead,
    markMessageRead,
    loadLegacyMessages,
    loadLegacyThread,
    replyToLegacyThread,
    markLegacyThreadRead,
  } = useAuth();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState("");
  const [threadLoading, setThreadLoading] = useState(false);
  const [threadLoaded, setThreadLoaded] = useState(false);
  const [threadError, setThreadError] = useState("");
  const [reply, setReply] = useState("");
  const [replyError, setReplyError] = useState("");
  const [sending, setSending] = useState(false);
  const [legacyListLoading, setLegacyListLoading] = useState(true);
  const [legacyListError, setLegacyListError] = useState("");
  const [selectedLegacyId, setSelectedLegacyId] = useState<string | null>(null);
  const [legacyThreadLoading, setLegacyThreadLoading] = useState(false);
  const [legacyThreadLoaded, setLegacyThreadLoaded] = useState(false);
  const [legacyThreadError, setLegacyThreadError] = useState("");
  const [legacyReply, setLegacyReply] = useState("");
  const [legacyReplyError, setLegacyReplyError] = useState("");
  const [legacySending, setLegacySending] = useState(false);
  const hasLoadedRef = useRef(false);
  const legacyLoadedRef = useRef(false);
  const replyKeyRef = useRef<string | null>(null);
  const selectedLegacyIdRef = useRef<string | null>(null);
  const markReadRef = useRef(markConversationRead);
  const legacyReplyScope = user ? `${user.role}:${user.id}` : "unauthenticated";

  useEffect(() => {
    markReadRef.current = markConversationRead;
  }, [markConversationRead]);

  const refreshConversations = useCallback(async () => {
    if (!hasLoadedRef.current) setListLoading(true);
    try {
      await loadConversations();
      setListError("");
    } catch (error) {
      setListError(error instanceof Error ? error.message : "Unable to load conversations.");
    } finally {
      hasLoadedRef.current = true;
      setListLoading(false);
    }
  }, [loadConversations]);

  const refreshLegacyMessages = useCallback(async () => {
    if (!legacyLoadedRef.current) setLegacyListLoading(true);
    try {
      await loadLegacyMessages();
      setLegacyListError("");
    } catch (error) {
      setLegacyListError(legacyRequestError(error, "Unable to load legacy messages."));
    } finally {
      legacyLoadedRef.current = true;
      setLegacyListLoading(false);
    }
  }, [loadLegacyMessages]);

  const refreshAll = useCallback(() => {
    void refreshConversations();
    void refreshLegacyMessages();
  }, [refreshConversations, refreshLegacyMessages]);

  useEffect(() => {
    const initialTimer = setTimeout(refreshAll, 0);
    const pollTimer = setInterval(() => {
      if (selectedId) {
        loadConversationMessages(selectedId)
          .then(messages => {
            if (messages.some(message => message.senderRole === "user" && !message.read)) {
              return markReadRef.current(selectedId);
            }
          })
          .catch(error => {
            setThreadError(error instanceof Error ? error.message : "Unable to refresh this conversation.");
          });
      }
      if (selectedLegacyId) {
        loadLegacyThread(selectedLegacyId)
          .then(thread => {
            if (thread.some(message =>
              message.legacyThreadId === selectedLegacyId &&
              message.senderRole === "user" &&
              !message.read
            )) {
              return markLegacyThreadRead(selectedLegacyId);
            }
          })
          .catch(error => setLegacyThreadError(legacyRequestError(error, "Unable to refresh this thread.")));
      }
    }, 20_000);
    return () => {
      clearTimeout(initialTimer);
      clearInterval(pollTimer);
    };
  }, [refreshAll, selectedId, selectedLegacyId, loadConversationMessages, loadLegacyThread, markLegacyThreadRead]);

  async function openConversation(conversationId: string) {
    setSelectedId(conversationId);
    setThreadLoading(true);
    setThreadLoaded(false);
    setThreadError("");
    setReplyError("");
    setReply("");
    replyKeyRef.current = null;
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
  }

  async function sendReply() {
    const body = reply.trim();
    if (!selectedId || !body || sending) return;
    setSending(true);
    setReplyError("");
    const key = replyKeyRef.current ?? requestKey();
    replyKeyRef.current = key;
    try {
      await sendConversationMessage(selectedId, body, key);
      replyKeyRef.current = null;
      setReply("");
      void refreshConversations();
    } catch (error) {
      setReplyError(error instanceof Error ? error.message : "Unable to send the reply.");
    } finally {
      setSending(false);
    }
  }

  async function openLegacyThread(rootId: string) {
    selectedLegacyIdRef.current = rootId;
    setSelectedLegacyId(rootId);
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
  }

  async function sendLegacyReply() {
    const body = legacyReply.trim();
    const rootId = selectedLegacyId;
    if (!rootId || !body || legacySending || !legacyThreadLoaded) return;
    setLegacySending(true);
    setLegacyReplyError("");
    const savedSubmission = getPendingLegacyReply(legacyReplyScope, rootId);
    const submission = savedSubmission?.body === legacyReply
      ? savedSubmission
      : savePendingLegacyReply(legacyReplyScope, rootId, legacyReply);
    try {
      await replyToLegacyThread(rootId, body, submission.key);
      clearPendingLegacyReply(legacyReplyScope, rootId, submission);
      if (selectedLegacyIdRef.current === rootId) setLegacyReply("");
      try {
        await loadLegacyThread(rootId);
        setLegacyThreadError("");
      } catch (error) {
        setLegacyReplyError(`Your reply was sent, but the thread could not refresh. ${legacyRequestError(error, "Try refreshing the thread.")}`);
      }
      void refreshLegacyMessages();
    } catch (error) {
      setLegacyReplyError(legacyRequestError(error, "Unable to send the reply."));
    } finally {
      setLegacySending(false);
    }
  }

  const selectedConversation = conversations.find(conversation => conversation.id === selectedId) ?? null;
  const selectedUser = selectedConversation ? conversationUser(selectedConversation) : null;
  const selectedLegacyRoot = legacyMessages.find(message => message.id === selectedLegacyId) ?? null;

  return (
    <section className="bg-white dark:bg-obsidian-900 border border-obsidian-100 dark:border-obsidian-800 rounded-2xl p-4 sm:p-6">
      <header className="flex items-start sm:items-center justify-between gap-3 mb-5">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-crimson-100 dark:bg-crimson-950/60 flex items-center justify-center flex-shrink-0">
            <Inbox className="w-5 h-5 text-crimson-600 dark:text-crimson-400" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-obsidian-900 dark:text-white" style={{ fontFamily: "Syne,sans-serif" }}>
              User Conversations
            </h2>
            <p className="text-xs text-obsidian-500 dark:text-obsidian-400">
              {conversations.length} total
              {unreadMessages > 0 && <span className="ml-2 text-crimson-600 dark:text-crimson-400 font-semibold">{unreadMessages} unread</span>}
            </p>
          </div>
        </div>
        <button type="button" onClick={refreshAll} aria-label="Refresh messages"
          className="p-2 rounded-lg text-obsidian-400 hover:text-crimson-600 hover:bg-obsidian-50 dark:hover:bg-obsidian-800 transition-colors">
          <RefreshCw className="w-4 h-4" />
        </button>
      </header>

      {listLoading ? (
        <p className="py-12 text-center text-sm text-obsidian-400">Loading conversations...</p>
      ) : listError ? (
        <div className="py-8 text-center">
          <p role="alert" className="text-sm text-red-600 dark:text-red-400 mb-3">{listError}</p>
          <button type="button" onClick={() => void refreshConversations()} className="text-sm text-crimson-600 dark:text-crimson-400 font-semibold hover:underline">Try again</button>
        </div>
      ) : conversations.length === 0 ? (
        <div className="py-12 text-center text-obsidian-400">
          <MessageSquare className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p className="text-sm">No conversations yet.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(240px,0.9fr)_minmax(0,1.7fr)] gap-4">
          <div className="space-y-2 max-h-[65vh] overflow-y-auto pr-1">
            {conversations.map(conversation => {
              const contact = conversationUser(conversation);
              const isUnread = conversation.lastMessage?.senderRole === "user" && !conversation.lastMessage.read;
              return (
                <button key={conversation.id} type="button" onClick={() => void openConversation(conversation.id)}
                  aria-pressed={selectedId === conversation.id}
                  className={`w-full text-left p-3.5 rounded-xl border transition-colors ${
                    selectedId === conversation.id
                      ? "border-crimson-300 dark:border-crimson-800 bg-crimson-50/60 dark:bg-crimson-950/20"
                      : isUnread
                        ? "border-crimson-100 dark:border-crimson-900 bg-crimson-50/30 dark:bg-crimson-950/10 hover:border-crimson-300"
                        : "border-obsidian-100 dark:border-obsidian-700 bg-obsidian-50/70 dark:bg-obsidian-800/50 hover:border-obsidian-300 dark:hover:border-obsidian-600"
                  }`}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-obsidian-900 dark:text-white truncate">{contact.name}</p>
                      {contact.email && <p className="text-[11px] text-obsidian-400 truncate">{contact.email}</p>}
                    </div>
                    {isUnread && <span className="flex-shrink-0 text-[10px] bg-crimson-600 text-white px-2 py-0.5 rounded-full font-semibold">Unread</span>}
                  </div>
                  <p className="mt-2 text-xs font-medium text-obsidian-700 dark:text-obsidian-200 truncate">{conversation.subject}</p>
                  <p className="mt-1 text-xs text-obsidian-500 dark:text-obsidian-400 line-clamp-2">{previewText(conversation)}</p>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <span className="text-[10px] text-obsidian-400">{formatDate(conversation.lastMessageAt)}</span>
                    <span className={`text-[10px] px-2 py-0.5 rounded-full capitalize ${
                      conversation.status === "open"
                        ? "bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400"
                        : "bg-obsidian-200 dark:bg-obsidian-700 text-obsidian-600 dark:text-obsidian-300"
                    }`}>{conversation.status}</span>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="min-w-0 rounded-xl border border-obsidian-100 dark:border-obsidian-700 overflow-hidden flex flex-col min-h-[420px]">
            {selectedConversation && selectedUser ? (
              <>
                <div className="px-4 py-3 border-b border-obsidian-100 dark:border-obsidian-700">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-sm text-obsidian-900 dark:text-white truncate">{selectedUser.name}</p>
                      {selectedUser.email && <p className="text-xs text-obsidian-500 dark:text-obsidian-400 truncate">{selectedUser.email}</p>}
                      <p className="mt-1 text-xs text-obsidian-600 dark:text-obsidian-300 break-words">{selectedConversation.subject}</p>
                    </div>
                    <span className={`text-[10px] px-2 py-0.5 rounded-full capitalize flex-shrink-0 ${
                      selectedConversation.status === "open"
                        ? "bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400"
                        : "bg-obsidian-200 dark:bg-obsidian-700 text-obsidian-600 dark:text-obsidian-300"
                    }`}>{selectedConversation.status}</span>
                  </div>
                </div>

                <div className="flex-1 max-h-[55vh] min-h-[260px] overflow-y-auto p-4 space-y-3">
                  {threadLoading ? (
                    <p className="py-12 text-center text-sm text-obsidian-400">Loading conversation...</p>
                  ) : !threadLoaded ? (
                    <p role="alert" className="py-12 text-center text-sm text-red-600 dark:text-red-400">{threadError || "Unable to load this conversation."}</p>
                  ) : conversationMessages.length === 0 ? (
                    <p className="py-12 text-center text-sm text-obsidian-400">No messages in this conversation yet.</p>
                  ) : conversationMessages.map((message: Message) => {
                    const isAdminMessage = message.senderRole === "admin";
                    return (
                      <div key={message.id} className={`flex ${isAdminMessage ? "justify-end" : "justify-start"}`}>
                        <div className={`max-w-[90%] sm:max-w-[80%] rounded-2xl px-3.5 py-2.5 ${
                          isAdminMessage
                            ? "bg-crimson-600 text-white rounded-br-md"
                            : "bg-obsidian-100 dark:bg-obsidian-800 text-obsidian-800 dark:text-obsidian-100 rounded-bl-md"
                        }`}>
                          <p className={`text-[10px] font-semibold mb-1 ${isAdminMessage ? "text-white/75" : "text-crimson-600 dark:text-crimson-400"}`}>
                            {isAdminMessage ? "Admin" : selectedUser.name}
                          </p>
                          <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">{message.body}</p>
                          <div className={`flex justify-end gap-2 mt-1.5 text-[10px] ${isAdminMessage ? "text-white/70" : "text-obsidian-400"}`}>
                            <span>{formatDate(message.createdAt)}</span>
                            <span>{isAdminMessage ? (message.read ? "Read" : "Sent") : (message.read ? "Read" : "Unread")}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  {threadError && threadLoaded && <p role="alert" className="text-xs text-red-600 dark:text-red-400 text-center">{threadError}</p>}
                </div>

                <div className="border-t border-obsidian-100 dark:border-obsidian-700 p-3.5">
                  <label htmlFor="admin-conversation-reply" className="sr-only">Reply to user</label>
                  <textarea id="admin-conversation-reply" rows={3} maxLength={5000} value={reply} disabled={sending}
                    onChange={event => { replyKeyRef.current = null; setReply(event.target.value); setReplyError(""); }}
                    placeholder="Write a reply..." className="w-full px-3 py-2.5 rounded-xl border border-obsidian-200 dark:border-obsidian-600 bg-white dark:bg-obsidian-900 text-sm text-obsidian-900 dark:text-obsidian-100 focus:outline-none focus:ring-2 focus:ring-crimson-500 resize-none disabled:opacity-60" />
                  {replyError && <p role="alert" className="mt-2 text-xs text-red-600 dark:text-red-400">{replyError}</p>}
                  <div className="flex justify-end mt-2">
                    <button type="button" onClick={() => void sendReply()} disabled={!reply.trim() || sending || !threadLoaded}
                      className="inline-flex items-center gap-2 px-4 py-2 bg-crimson-600 hover:bg-crimson-700 disabled:opacity-50 text-white text-xs font-semibold rounded-lg transition-colors">
                      <Send className="w-3.5 h-3.5" /> {sending ? "Sending..." : "Send Reply"}
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-8 text-obsidian-400">
                <MessageSquare className="w-10 h-10 mb-3 opacity-30" />
                <p className="text-sm font-medium">Select a conversation</p>
                <p className="text-xs mt-1">The message history and reply box will appear here.</p>
              </div>
            )}
          </div>
        </div>
      )}

      <div className="mt-6 border-t border-obsidian-100 dark:border-obsidian-800 pt-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-obsidian-800 dark:text-obsidian-200">
              Legacy contact messages ({legacyMessages.length})
            </h3>
            <p className="mt-1 mb-3 text-xs text-obsidian-400">
              Preserved contact requests and replies, kept in their original message threads.
            </p>
          </div>
          <button type="button" onClick={() => void refreshLegacyMessages()} aria-label="Refresh legacy messages"
            className="p-2 rounded-lg text-obsidian-400 hover:text-crimson-600 hover:bg-obsidian-50 dark:hover:bg-obsidian-800 transition-colors">
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
        {legacyListLoading ? (
          <p className="py-8 text-center text-sm text-obsidian-400">Loading legacy messages...</p>
        ) : legacyListError ? (
          <div className="py-6 text-center">
            <p role="alert" className="text-sm text-red-600 dark:text-red-400 mb-3">{legacyListError}</p>
            <button type="button" onClick={() => void refreshLegacyMessages()} className="text-sm text-crimson-600 dark:text-crimson-400 font-semibold hover:underline">Try again</button>
          </div>
        ) : legacyMessages.length === 0 ? (
          <div className="py-8 text-center text-obsidian-400">
            <p className="text-sm">No legacy contact messages.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {legacyMessages.map(message => (
              <article key={message.id} className="p-3 rounded-xl border border-obsidian-100 dark:border-obsidian-700 bg-obsidian-50/60 dark:bg-obsidian-800/40">
                <button type="button" onClick={() => void openLegacyThread(message.id)}
                  className="w-full text-left rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson-500">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-obsidian-800 dark:text-obsidian-200">{message.fromName}</p>
                      <p className="text-[11px] text-obsidian-400 break-all">{message.fromEmail}</p>
                    </div>
                    <time className="text-[10px] text-obsidian-400">{formatDate(message.createdAt)}</time>
                  </div>
                  <p className="mt-2 text-xs font-medium text-obsidian-800 dark:text-obsidian-200">{message.subject}</p>
                  <p className="mt-1 text-xs text-obsidian-500 dark:text-obsidian-400 whitespace-pre-wrap break-words line-clamp-4">{message.body}</p>
                  <span className="mt-2 inline-flex text-[10px] font-semibold text-crimson-600 dark:text-crimson-400">Open thread and reply</span>
                </button>
                {!message.read && (
                  <div className="mt-2 flex justify-end">
                    <button type="button" onClick={() => markMessageRead(message.id)} className="text-[10px] font-semibold text-crimson-600 dark:text-crimson-400 hover:underline">Mark original read</button>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </div>

      {selectedLegacyId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => { selectedLegacyIdRef.current = null; setSelectedLegacyId(null); }} />
          <div role="dialog" aria-modal="true" aria-labelledby="admin-legacy-thread-title"
            className="relative z-10 flex w-full max-w-2xl max-h-[90vh] flex-col overflow-hidden rounded-2xl border border-obsidian-100 dark:border-obsidian-700 bg-white dark:bg-obsidian-900 shadow-2xl">
            <div className="flex items-start gap-3 border-b border-obsidian-100 dark:border-obsidian-800 p-5 sm:p-6">
              <div className="min-w-0 flex-1">
                <p className="text-xs text-crimson-600 dark:text-crimson-400 font-semibold uppercase tracking-wide mb-1">Legacy message thread</p>
                <h2 id="admin-legacy-thread-title" className="text-lg font-bold text-obsidian-900 dark:text-white break-words" style={{ fontFamily: "Syne,sans-serif" }}>
                  {selectedLegacyRoot?.subject ?? "Contact message"}
                </h2>
                {selectedLegacyRoot && (
                  <p className="mt-1 text-xs text-obsidian-500 dark:text-obsidian-400 break-words">
                    {selectedLegacyRoot.fromName}{selectedLegacyRoot.fromEmail ? ` · ${selectedLegacyRoot.fromEmail}` : ""}
                  </p>
                )}
              </div>
              <button type="button" onClick={() => { selectedLegacyIdRef.current = null; setSelectedLegacyId(null); }} aria-label="Close legacy message thread"
                className="p-2 rounded-lg text-obsidian-400 hover:text-obsidian-800 dark:hover:text-white hover:bg-obsidian-100 dark:hover:bg-obsidian-800">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-3 min-h-[220px]">
              {legacyThreadLoading ? (
                <p className="py-12 text-center text-sm text-obsidian-400">Loading message thread...</p>
              ) : !legacyThreadLoaded ? (
                <div className="py-10 text-center">
                  <p role="alert" className="text-sm text-red-600 dark:text-red-400 mb-3">{legacyThreadError || "Unable to load this message thread."}</p>
                  <button type="button" onClick={() => void openLegacyThread(selectedLegacyId)} className="text-sm text-crimson-600 dark:text-crimson-400 font-semibold hover:underline">Try again</button>
                </div>
              ) : legacyThreadMessages.length === 0 ? (
                <p className="py-12 text-center text-sm text-obsidian-400">No messages in this thread yet.</p>
              ) : legacyThreadMessages.map((message: Message) => {
                const isAdminMessage = message.senderRole === "admin";
                return (
                  <div key={message.id} className={`flex ${isAdminMessage ? "justify-end" : "justify-start"}`}>
                    <div className={`max-w-[90%] sm:max-w-[80%] rounded-2xl px-3.5 py-2.5 ${
                      isAdminMessage
                        ? "bg-crimson-600 text-white rounded-br-md"
                        : "bg-obsidian-100 dark:bg-obsidian-800 text-obsidian-800 dark:text-obsidian-100 rounded-bl-md"
                    }`}>
                      <p className={`text-[10px] font-semibold mb-1 ${isAdminMessage ? "text-white/75" : "text-crimson-600 dark:text-crimson-400"}`}>
                        {isAdminMessage ? "Admin" : selectedLegacyRoot?.fromName || "User"}
                      </p>
                      <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">{message.body}</p>
                      <div className={`flex justify-end gap-2 mt-1.5 text-[10px] ${isAdminMessage ? "text-white/70" : "text-obsidian-400"}`}>
                        <span>{formatDate(message.createdAt)}</span>
                        <span>{isAdminMessage ? (message.read ? "Read" : "Sent") : (message.read ? "Read" : "Unread")}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
              {legacyThreadError && legacyThreadLoaded && <p role="alert" className="text-xs text-red-600 dark:text-red-400 text-center">{legacyThreadError}</p>}
            </div>

            <div className="border-t border-obsidian-100 dark:border-obsidian-700 p-3.5">
              <label htmlFor="admin-legacy-reply" className="sr-only">Reply to legacy message</label>
              <textarea id="admin-legacy-reply" rows={3} maxLength={5000} value={legacyReply}
                disabled={legacySending || !legacyThreadLoaded}
                onChange={event => {
                  const draft = event.target.value;
                  if (selectedLegacyId) savePendingLegacyReply(legacyReplyScope, selectedLegacyId, draft);
                  setLegacyReply(draft);
                  setLegacyReplyError("");
                }}
                placeholder="Write a reply..." className="w-full px-3 py-2.5 rounded-xl border border-obsidian-200 dark:border-obsidian-600 bg-white dark:bg-obsidian-900 text-sm text-obsidian-900 dark:text-obsidian-100 focus:outline-none focus:ring-2 focus:ring-crimson-500 resize-none disabled:opacity-60" />
              {legacyReplyError && <p role="alert" className="mt-2 text-xs text-red-600 dark:text-red-400">{legacyReplyError}</p>}
              <div className="flex justify-end mt-2">
                <button type="button" onClick={() => void sendLegacyReply()} disabled={!legacyReply.trim() || legacySending || !legacyThreadLoaded}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-crimson-600 hover:bg-crimson-700 disabled:opacity-50 text-white text-xs font-semibold rounded-lg transition-colors">
                  <Send className="w-3.5 h-3.5" /> {legacySending ? "Sending..." : "Send Reply"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
