"use client";
import { useState, useEffect, useCallback, useRef } from "react";

const API       = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000/api";
const TOKEN_KEY = "ll_token";

function tok() {
  if (typeof window === "undefined") return "";
  return localStorage.getItem(TOKEN_KEY) ?? "";
}

export interface AppNotification {
  id: string;
  userId: string | null | { _id: string; fullName: string; email: string; avatar: string };
  subject: string;   // ← matches your schema (not "title")
  message: string;
  type: "info" | "success" | "warning" | "email" | "message";
  read: boolean;
  createdAt: string;
  relatedConversationId?: string | null;
  relatedMessageId?: string | null;
}

async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = tok();
  const res = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers as Record<string, string> ?? {}),
    },
  });
  if (!res.ok) throw new Error(res.statusText);
  if (res.status === 204) return {} as T;
  const data = await res.json();
  // normalize _id → id
  if (Array.isArray(data)) {
    return data.map((d: Record<string, unknown>) => ({ ...d, id: d._id ?? d.id })) as T;
  }
  return { ...data, id: (data as Record<string, unknown>)._id ?? (data as Record<string, unknown>).id } as T;
}

export function useNotifications() {
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount,   setUnreadCount]   = useState(0);
  const mountedRef  = useRef(true);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, []);

  const fetchNotifications = useCallback(async () => {
    if (!tok()) return;
    try {
      const data = await apiFetch<AppNotification[]>("/notifications");
      if (!mountedRef.current) return;
      setNotifications(data);
      setUnreadCount(data.filter(n => !n.read).length);
    } catch {
      // user not logged in — ignore silently
    }
  }, []);

  // Fetch on mount + poll every 20 seconds
  useEffect(() => {
    const initialTimer = setTimeout(() => { void fetchNotifications(); }, 0);
    intervalRef.current = setInterval(fetchNotifications, 20_000);
    return () => {
      clearTimeout(initialTimer);
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [fetchNotifications]);

  useEffect(() => {
    const handleNotificationRefresh = () => { void fetchNotifications(); };
    window.addEventListener("lifeline:notifications-refresh", handleNotificationRefresh);
    return () => window.removeEventListener("lifeline:notifications-refresh", handleNotificationRefresh);
  }, [fetchNotifications]);

  // Mark one notification as read
  async function markRead(id: string) {
    try {
      await apiFetch(`/notifications/${id}/read`, { method: "PUT" }); // PUT matches your router
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
      setUnreadCount(prev => Math.max(0, prev - 1));
    } catch { /* ignore */ }
  }

  // Mark all as read
  async function markAllRead() {
    try {
      await apiFetch("/notifications/read-all", { method: "PUT" }); // PUT matches your router
      setNotifications(prev => prev.map(n => ({ ...n, read: true })));
      setUnreadCount(0);
    } catch { /* ignore */ }
  }

  // Delete a notification (admin only)
  async function deleteNotification(id: string) {
    try {
      await apiFetch(`/notifications/${id}`, { method: "DELETE" });
      const wasUnread = notifications.find(n => n.id === id)?.read === false;
      setNotifications(prev => prev.filter(n => n.id !== id));
      if (wasUnread) setUnreadCount(prev => Math.max(0, prev - 1));
    } catch { /* ignore */ }
  }

  // Admin broadcast (calls existing /broadcast endpoint)
  async function sendBroadcast(subject: string, message: string, type = "info") {
    await apiFetch("/notifications/broadcast", {
      method: "POST",
      body: JSON.stringify({ subject, message, type }),
    });
    await fetchNotifications();
  }

  return {
    notifications,
    unreadCount,
    fetchNotifications,
    markRead,
    markAllRead,
    deleteNotification,
    sendBroadcast,
  };
}