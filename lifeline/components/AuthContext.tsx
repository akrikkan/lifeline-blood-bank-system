"use client";
import { createContext, useContext, useEffect, useState, ReactNode } from "react";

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
  userId: string;
  subject: string;
  message: string;
  type: "info" | "success" | "warning" | "email";
  read: boolean;
  createdAt: string;
}

export interface Message {
  id: string;
  fromUserId: string;
  fromName: string;
  fromEmail: string;
  subject: string;
  body: string;
  read: boolean;
  createdAt: string;
}

interface AuthContextType {
  user: User | null;
  isAdmin: boolean;
  isLoggedIn: boolean;
  users: User[];
  notifications: Notification[];
  messages: Message[];
  login: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  signup: (data: Omit<User, "id" | "role" | "createdAt" | "avatar">) => Promise<{ ok: boolean; error?: string }>;
  logout: () => void;
  sendNotificationToAll: (subject: string, message: string) => Promise<void>;
  sendNotificationToUser: (userId: string, subject: string, message: string) => void;
  markNotificationRead: (id: string) => void;
  sendMessage: (subject: string, body: string) => void;
  markMessageRead: (id: string) => void;
  unreadNotifs: number;
  unreadMessages: number;
}

const AuthContext = createContext<AuthContextType>({} as AuthContextType);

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
    throw new Error(errorMessage);
  }

  if (res.status === 204) return {} as T;
  const raw = await res.json();
  return normalizeId<T>(raw);
}

function tok(): string {
  return typeof window !== "undefined" ? (localStorage.getItem(TOKEN_KEY) ?? "") : "";
}

// ── Provider ──────────────────────────────────────────────────────────────────
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user,          setUser]          = useState<User | null>(null);
  const [users,         setUsers]         = useState<User[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [messages,      setMessages]      = useState<Message[]>([]);
  const [loaded,        setLoaded]        = useState(false);

  // Restore session on mount
  useEffect(() => {
    const token = tok();
    if (!token) { setLoaded(true); return; }

    api<{ user: User }>("/auth/me", {}, token)
      .then(({ user: me }) => {
        setUser(me);
        loadUsers(token);
        loadNotifs(token, me.id);
        loadMessages(token);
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
      const { notifications: notifs } = await api<{ notifications: Notification[]; unreadCount: number }>(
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
      loadMessages(token);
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
      loadMessages(token);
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
    api(`/notifications/${id}/read`, { method: "PATCH" }, tok())
      .catch(() => {
        // Roll back on failure
        setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: false } : n));
      });
  }

  // ── sendMessage ───────────────────────────────────────────────────────────
  function sendMessage(subject: string, body: string): void {
    api<Message>("/messages", { method: "POST", body: JSON.stringify({ subject, body }) }, tok())
      .then(msg => setMessages(prev => [msg, ...prev]))
      .catch(console.error);
  }

  // ── markMessageRead ───────────────────────────────────────────────────────
  function markMessageRead(id: string): void {
    setMessages(prev => prev.map(m => m.id === id ? { ...m, read: true } : m));
    api(`/messages/${id}/read`, { method: "PATCH" }, tok())
      .catch(() => {
        setMessages(prev => prev.map(m => m.id === id ? { ...m, read: false } : m));
      });
  }

  const myNotifs       = user ? notifications.filter(n => n.userId === user.id) : [];
  const unreadNotifs   = myNotifs.filter(n => !n.read).length;
  const unreadMessages = messages.filter(m => !m.read).length;

  if (!loaded) return <div style={{ visibility: "hidden" }}>{children}</div>;

  return (
    <AuthContext.Provider value={{
      user,
      isAdmin:    user?.role === "admin",
      isLoggedIn: !!user,
      users,
      notifications: myNotifs,
      messages,
      login,
      signup,
      logout,
      sendNotificationToAll,
      sendNotificationToUser,
      markNotificationRead,
      sendMessage,
      markMessageRead,
      unreadNotifs,
      unreadMessages,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() { return useContext(AuthContext); }