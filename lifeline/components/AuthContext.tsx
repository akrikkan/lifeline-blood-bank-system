"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState, ReactNode } from "react";

const API       = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000/api";
const TOKEN_KEY = "ll_token";

// ── Types ─────────────────────────────────────────────────────────────────────
export interface User {
  id: string;
  email: string;
  password?: string;
  fullName: string;
  dob: string;
  address: string;
  district: string;
  bloodType: string;
  role: "admin" | "user";
  createdAt: string;
  avatar: string;
}

export interface Notification {
  id: string;
  userId: string | null;
  subject: string;
  message: string;
  type: "info" | "success" | "warning" | "email" | "message";
  read: boolean;
  createdAt: string;
  relatedConversationId?: string | null;
  relatedMessageId?: string | null;
}

export interface Message {
  id: string;
  conversationId?: string | null;
  legacyThreadId?: string | null;
  senderId?: string | null;
  senderRole?: "user" | "admin" | null;
  recipientId?: string | null;
  recipientRole?: "user" | "admin" | null;
  fromUserId?: string | null;
  fromName?: string | null;
  fromEmail?: string | null;
  subject?: string | null;
  body: string;
  read: boolean;
  readAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface ConversationMessagePreview {
  id: string;
  body: string;
  senderRole?: "user" | "admin";
  read: boolean;
  readAt?: string | null;
  createdAt: string;
}

export interface Conversation {
  id: string;
  userId: string | Pick<User, "id" | "fullName" | "email"> | null;
  subject: string;
  status: "open" | "closed";
  lastMessage: Message | ConversationMessagePreview | null;
  lastMessageAt: string | null;
  createdAt: string;
  updatedAt: string;
}

interface AuthContextType {
  user: User | null;
  isAdmin: boolean;
  isLoggedIn: boolean;
  users: User[];
  notifications: Notification[];
  messages: Message[];
  conversations: Conversation[];
  conversationMessages: Message[];
  login: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  signup: (data: Omit<User, "id" | "role" | "createdAt" | "avatar">) => Promise<{ ok: boolean; error?: string }>;
  logout: () => void;
  sendNotificationToAll: (subject: string, message: string) => Promise<void>;
  sendNotificationToUser: (userId: string, subject: string, message: string) => void;
  markNotificationRead: (id: string) => void;
  sendMessage: (subject: string, body: string, idempotencyKey?: string) => Promise<{ conversation: Conversation; message: Message }>;
  loadConversations: () => Promise<Conversation[]>;
  loadConversationMessages: (conversationId: string) => Promise<Message[]>;
  sendConversationMessage: (conversationId: string, body: string, idempotencyKey?: string) => Promise<Message>;
  markConversationRead: (conversationId: string) => Promise<void>;
  legacyMessages: Message[];
  legacyThreadMessages: Message[];
  loadLegacyMessages: () => Promise<Message[]>;
  loadLegacyThread: (rootId: string) => Promise<Message[]>;
  replyToLegacyThread: (rootId: string, body: string, requestKey: string) => Promise<Message>;
  markLegacyThreadRead: (rootId: string) => Promise<void>;
  markMessageRead: (id: string) => void;
  unreadNotifs: number;
  unreadMessages: number;
}

const AuthContext = createContext<AuthContextType>({} as AuthContextType);

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "ApiError";
  }
}

// ── Normalize MongoDB _id → id ────────────────────────────────────────────────
function normalizeId<T>(data: T): T {
  if (Array.isArray(data)) return data.map(normalizeId) as unknown as T;
  if (data !== null && typeof data === "object") {
    const obj = data as Record<string, unknown>;
    if ("_id" in obj) {
      if (!("id" in obj) || obj.id === undefined) obj.id = obj._id;
      delete obj._id;
    }
    for (const key of Object.keys(obj)) {
      if (obj[key] !== null && typeof obj[key] === "object") {
        obj[key] = normalizeId(obj[key]);
      }
    }
  }
  return data;
}

// ── API helper ────────────────────────────────────────────────────────────────
async function api<T>(path: string, options: RequestInit = {}, token?: string): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers as Record<string, string> ?? {}),
    },
  });

  if (!res.ok) {
    let errorMessage = res.statusText || "Request failed";
    try {
      const err = await res.json();
      // FIX: backend now returns `error` field — check both error and message
      errorMessage = err.error ?? err.message ?? errorMessage;
    } catch {
      // body is not JSON — keep statusText
    }
    throw new ApiError(errorMessage, res.status);
  }

  if (res.status === 204) return {} as T;
  const raw = await res.json();
  return normalizeId<T>(raw);
}

function tok(): string {
  return typeof window !== "undefined" ? (localStorage.getItem(TOKEN_KEY) ?? "") : "";
}

function createIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function refreshNotificationArea(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("lifeline:notifications-refresh"));
  }
}

// ── Provider ──────────────────────────────────────────────────────────────────
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user,          setUser]          = useState<User | null>(null);
  const [users,         setUsers]         = useState<User[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [messages,      setMessages]      = useState<Message[]>([]);
  const [legacyMessages, setLegacyMessages] = useState<Message[]>([]);
  const [legacyThreadMessages, setLegacyThreadMessages] = useState<Message[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [conversationMessages, setConversationMessages] = useState<Message[]>([]);
  const [userUnreadMessages, setUserUnreadMessages] = useState(0);
  const [loaded,        setLoaded]        = useState(false);
  const legacyThreadSnapshot = useRef<{ rootId: string; messages: Message[] } | null>(null);

  // Restore session on mount
  useEffect(() => {
    const token = tok();
    if (!token) {
      const timer = setTimeout(() => setLoaded(true), 0);
      return () => clearTimeout(timer);
    }

    api<{ user: User }>("/auth/me", {}, token)
      .then(({ user: me }) => {
        setUser(me);
        loadUsers(token);
        loadNotifs(token, me.id);
        if (me.role === "admin") loadMessages(token);
      })
      .catch(() => {
        // Token expired/invalid — clear so user isn't stuck on blank screen
        localStorage.removeItem(TOKEN_KEY);
      })
      .finally(() => setLoaded(true));
  }, []);

  async function loadUsers(token: string): Promise<void> {
    try {
      const list = await api<User[]>("/auth/users", {}, token);
      setUsers(list);
    } catch {
      // Non-admin — silently ignore 403
    }
  }

  async function loadNotifs(token: string, userId: string): Promise<void> {
    try {
      const notifs = await api<Notification[]>(
        "/notifications", {}, token
      );
      setNotifications(notifs.map(n => ({ ...n, userId })));
    } catch {
      // Silently ignore
    }
  }

  async function loadMessages(token: string): Promise<void> {
    try {
      const msgs = await api<Message[]>("/messages", {}, token);
      setMessages(msgs);
    } catch {
      // Silently ignore
    }
  }

  const loadConversations = useCallback(async (): Promise<Conversation[]> => {
    const token = tok();
    const [list, unread] = await Promise.all([
      api<Conversation[]>("/messages/conversations", {}, token),
      api<{ count: number }>("/messages/unread-count", {}, token),
    ]);
    if (tok() !== token) return [];
    setConversations(list);
    setUserUnreadMessages(unread.count);
    return list;
  }, []);

  const loadConversationMessages = useCallback(async (conversationId: string): Promise<Message[]> => {
    const token = tok();
    const result = await api<Message[]>(
      `/messages/conversations/${encodeURIComponent(conversationId)}/messages`,
      {},
      token
    );
    if (tok() !== token) return [];
    setConversationMessages(result);
    return result;
  }, []);

  const loadLegacyMessages = useCallback(async (): Promise<Message[]> => {
    const token = tok();
    const result = await api<Message[]>("/messages/legacy", {}, token);
    if (tok() !== token) return [];
    setLegacyMessages(result);
    return result;
  }, []);

  const loadLegacyThread = useCallback(async (rootId: string): Promise<Message[]> => {
    const token = tok();
    const result = await api<Message[]>(
      `/messages/legacy/${encodeURIComponent(rootId)}/thread`,
      {},
      token
    );
    if (tok() !== token) return [];
    legacyThreadSnapshot.current = { rootId, messages: result };
    setLegacyThreadMessages(result);
    return result;
  }, []);

  const replyToLegacyThread = useCallback(async (
    rootId: string,
    body: string,
    requestKey: string
  ): Promise<Message> => {
    const token = tok();
    const message = await api<Message>(
      `/messages/legacy/${encodeURIComponent(rootId)}/replies`,
      {
        method: "POST",
        headers: { "Idempotency-Key": requestKey },
        body: JSON.stringify({ body }),
      },
      token
    );
    if (tok() !== token) return message;
    if (legacyThreadSnapshot.current?.rootId === rootId) {
      const current = legacyThreadSnapshot.current.messages;
      const updated = current.some(item => item.id === message.id)
        ? current
        : [...current, message];
      legacyThreadSnapshot.current = { rootId, messages: updated };
      setLegacyThreadMessages(updated);
    }
    return message;
  }, []);

  const markLegacyThreadRead = useCallback(async (rootId: string): Promise<void> => {
    const token = tok();
    const snapshot = legacyThreadSnapshot.current?.rootId === rootId
      ? legacyThreadSnapshot.current.messages
      : await api<Message[]>(
        `/messages/legacy/${encodeURIComponent(rootId)}/thread`,
        {},
        token
      );
    const incomingRole = user?.role === "admin" ? "user" : "admin";
    const result = await api<{ messagesRead: number }>(
      `/messages/legacy/${encodeURIComponent(rootId)}/read`,
      { method: "PATCH" },
      token
    );
    if (tok() !== token) return;

    const readAt = new Date().toISOString();
    const updated = snapshot.map(message =>
      message.legacyThreadId === rootId && message.senderRole === incomingRole
        ? { ...message, read: true, readAt }
        : message
    );
    legacyThreadSnapshot.current = { rootId, messages: updated };
    setLegacyThreadMessages(updated);
    setUserUnreadMessages(prev => Math.max(0, prev - result.messagesRead));
  }, [user?.role]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    const refreshConversations = () => {
      loadConversations().catch(error => {
        if (active) {
          console.error("Unable to load conversations:", error instanceof Error ? error.message : error);
        }
      });
    };
    const initialTimer = setTimeout(refreshConversations, 0);
    const pollTimer = setInterval(refreshConversations, 20_000);
    return () => {
      active = false;
      clearTimeout(initialTimer);
      clearInterval(pollTimer);
    };
  }, [user, loadConversations]);

  // ── login ─────────────────────────────────────────────────────────────────
  async function login(email: string, password: string): Promise<{ ok: boolean; error?: string }> {
    try {
      const { token, user: loggedIn } = await api<{ token: string; user: User }>(
        "/auth/login", { method: "POST", body: JSON.stringify({ email, password }) }
      );
      localStorage.setItem(TOKEN_KEY, token);
      setUser(loggedIn);
      loadUsers(token);
      loadNotifs(token, loggedIn.id);
      if (loggedIn.role === "admin") loadMessages(token);
      else setMessages([]);
      return { ok: true };
    } catch (err: unknown) {
      return { ok: false, error: err instanceof Error ? err.message : "Login failed" };
    }
  }

  // ── signup ────────────────────────────────────────────────────────────────
  // FIX: was calling /auth/signup which didn't exist on backend (/register was
  // the only route). Now calls /auth/signup which backend handles via alias.
  async function signup(
    data: Omit<User, "id" | "role" | "createdAt" | "avatar">
  ): Promise<{ ok: boolean; error?: string }> {
    try {
      const { token, user: created } = await api<{ token: string; user: User }>(
        "/auth/signup", { method: "POST", body: JSON.stringify(data) }
      );
      localStorage.setItem(TOKEN_KEY, token);
      setUser(created);
      loadUsers(token);
      loadNotifs(token, created.id);
      if (created.role === "admin") loadMessages(token);
      else setMessages([]);
      return { ok: true };
    } catch (err: unknown) {
      return { ok: false, error: err instanceof Error ? err.message : "Signup failed" };
    }
  }

  // ── logout ────────────────────────────────────────────────────────────────
  function logout(): void {
    localStorage.removeItem(TOKEN_KEY);
    setUser(null);
    setUsers([]);
    setNotifications([]);
    setMessages([]);
    setLegacyMessages([]);
    setLegacyThreadMessages([]);
    legacyThreadSnapshot.current = null;
    setConversations([]);
    setConversationMessages([]);
    setUserUnreadMessages(0);
  }

  // ── sendNotificationToAll ─────────────────────────────────────────────────
  async function sendNotificationToAll(subject: string, message: string): Promise<void> {
    try {
      await api(
        "/notifications/broadcast",
        { method: "POST", body: JSON.stringify({ subject, message, type: "info" }) },
        tok()
      );
    } catch (err: unknown) {
      console.error("Broadcast failed:", err instanceof Error ? err.message : err);
    }
  }

  // ── sendNotificationToUser ────────────────────────────────────────────────
  function sendNotificationToUser(userId: string, subject: string, message: string): void {
    const newNotif: Notification = {
      id:        `local-${Date.now()}`,
      userId,
      subject,
      message,
      type:      "info",
      read:      false,
      createdAt: new Date().toISOString(),
    };
    setNotifications(prev => [...prev, newNotif]);
  }

  // ── markNotificationRead ──────────────────────────────────────────────────
  function markNotificationRead(id: string): void {
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
    // Skip server call for local-only notifications (no DB record)
    if (id.startsWith("local-")) return;
    api(`/notifications/${id}/read`, { method: "PUT" }, tok())
      .catch(() => {
        // Roll back on failure
        setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: false } : n));
      });
  }

  // ── sendMessage ───────────────────────────────────────────────────────────
  async function sendMessage(
    subject: string,
    body: string,
    idempotencyKey = createIdempotencyKey()
  ): Promise<{ conversation: Conversation; message: Message }> {
    const token = tok();
    const result = await api<{ conversation: Conversation; message: Message }>(
      "/messages/conversations",
      {
        method: "POST",
        headers: { "Idempotency-Key": idempotencyKey },
        body: JSON.stringify({ subject, body }),
      },
      token
    );
    if (tok() !== token) return result;
    const conversation = {
      ...result.conversation,
      status: "open" as const,
      lastMessage: result.message,
      lastMessageAt: result.message.createdAt ?? result.conversation.lastMessageAt ?? result.conversation.createdAt,
    };
    setConversations(prev => [
      conversation,
      ...prev.filter(item => item.id !== conversation.id),
    ]);
    setConversationMessages([result.message]);
    return { ...result, conversation };
  }

  async function sendConversationMessage(
    conversationId: string,
    body: string,
    idempotencyKey = createIdempotencyKey()
  ): Promise<Message> {
    const token = tok();
    const message = await api<Message>(
      `/messages/conversations/${encodeURIComponent(conversationId)}/messages`,
      {
        method: "POST",
        headers: { "Idempotency-Key": idempotencyKey },
        body: JSON.stringify({ body }),
      },
      token
    );
    if (tok() !== token) return message;
    setConversationMessages(prev => [...prev, message]);
    setConversations(prev => prev.map(conversation =>
      conversation.id === conversationId
        ? {
          ...conversation,
          status: "open",
          lastMessage: message,
          lastMessageAt: message.createdAt ?? conversation.lastMessageAt,
        }
        : conversation
    ));
    return message;
  }

  async function markConversationRead(conversationId: string): Promise<void> {
    const token = tok();
    const result = await api<{ messagesRead: number }>(
      `/messages/conversations/${encodeURIComponent(conversationId)}/read`,
      { method: "PATCH" },
      token
    );
    if (tok() !== token) return;
    const incomingRole = user?.role === "admin" ? "user" : "admin";
    const readAt = new Date().toISOString();
    setConversationMessages(prev => prev.map(message =>
      message.conversationId === conversationId && message.senderRole === incomingRole
        ? { ...message, read: true, readAt }
        : message
    ));
    setConversations(prev => prev.map(conversation => {
      if (conversation.id !== conversationId || !conversation.lastMessage) return conversation;
      return conversation.lastMessage.senderRole === incomingRole
        ? { ...conversation, lastMessage: { ...conversation.lastMessage, read: true, readAt } }
        : conversation;
    }));
    setUserUnreadMessages(prev => Math.max(0, prev - result.messagesRead));
    setNotifications(prev => prev.map(notification =>
      notification.relatedConversationId === conversationId && notification.type === "message"
        ? { ...notification, read: true }
        : notification
    ));
    refreshNotificationArea();
  }

  // ── markMessageRead ───────────────────────────────────────────────────────
  function markMessageRead(id: string): void {
    setMessages(prev => prev.map(m => m.id === id ? { ...m, read: true } : m));
    setLegacyMessages(prev => prev.map(m => m.id === id ? { ...m, read: true } : m));
    api(`/messages/${id}/read`, { method: "PATCH" }, tok())
      .catch(() => {
        setMessages(prev => prev.map(m => m.id === id ? { ...m, read: false } : m));
        setLegacyMessages(prev => prev.map(m => m.id === id ? { ...m, read: false } : m));
      });
  }

  const myNotifs       = user ? notifications.filter(n => n.userId === user.id) : [];
  const unreadNotifs   = myNotifs.filter(n => !n.read).length;
  const legacyUnreadMessages = user?.role === "admin"
    ? messages.filter(message =>
      !message.conversationId &&
      (message.recipientRole === undefined || message.recipientRole === null) &&
      !message.read
    ).length
    : 0;
  const unreadMessages = userUnreadMessages + legacyUnreadMessages;

  if (!loaded) return <div style={{ visibility: "hidden" }}>{children}</div>;

  return (
    <AuthContext.Provider value={{
      user,
      isAdmin:    user?.role === "admin",
      isLoggedIn: !!user,
      users,
      notifications: myNotifs,
      messages,
      conversations,
      conversationMessages,
      login,
      signup,
      logout,
      sendNotificationToAll,
      sendNotificationToUser,
      markNotificationRead,
      sendMessage,
      loadConversations,
      loadConversationMessages,
      sendConversationMessage,
      markConversationRead,
      legacyMessages,
      legacyThreadMessages,
      loadLegacyMessages,
      loadLegacyThread,
      replyToLegacyThread,
      markLegacyThreadRead,
      markMessageRead,
      unreadNotifs,
      unreadMessages,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() { return useContext(AuthContext); }