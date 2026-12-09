"use client";
import { useState, useEffect, useCallback, useRef } from "react";

const API       = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000/api").replace(/\/+$/, "");
const TOKEN_KEY = "ll_token";

function tok(): string {
  if (typeof window === "undefined") return "";
  return localStorage.getItem(TOKEN_KEY) ?? "";
}

// ── Normalize MongoDB _id → id on every API response ─────────────────────────
function normalizeId<T>(data: unknown): T {
  if (Array.isArray(data)) return data.map(normalizeId) as unknown as T;
  if (data !== null && typeof data === "object") {
    const obj = data as Record<string, unknown>;
    if ("_id" in obj) {
      if (!("id" in obj) || obj.id === undefined) {
        obj.id = obj._id;
      }
      delete obj._id;
    }
    for (const key of Object.keys(obj)) {
      if (obj[key] !== null && typeof obj[key] === "object") {
        obj[key] = normalizeId(obj[key]);
      }
    }
  }
  return data as T;
}

// ── apiFetch with 429 retry + exponential back-off ────────────────────────────
async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
  _retries = 2,
): Promise<T> {
  const token = tok();
  const url = `${API}${path.startsWith("/") ? path : `/${path}`}`;
  let res: Response;

  try {
    res = await fetch(url, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers as Record<string, string> ?? {}),
      },
    });
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(
      `Unable to reach the LifeLine API at ${API}. Start the backend with ` +
      `"cd D:\\LifeLine\\lifeline-backend; npm run dev". ${reason}`
    );
  }

  if (!res.ok) {
    if (res.status === 429 && _retries > 0) {
      const delay = (3 - _retries) * 800;
      await new Promise(resolve => setTimeout(resolve, delay));
      return apiFetch<T>(path, options, _retries - 1);
    }

    let errorMessage = res.statusText || "API error";
    try {
      const err = await res.json();
      errorMessage = err.error ?? err.message ?? errorMessage;
    } catch {
      // response body is not JSON — keep statusText
    }
    throw new Error(errorMessage);
  }

  if (res.status === 204) return {} as T;
  let raw: unknown;
  try {
    raw = await res.json();
  } catch {
    throw new Error(`LifeLine API returned invalid JSON for ${path} (HTTP ${res.status}).`);
  }
  return normalizeId<T>(raw);
}

// ── Types ─────────────────────────────────────────────────────────────────────

// NEW: GeoJSON point returned by the backend for map-enabled blood banks
export interface GeoLocation {
  type: "Point";
  coordinates: [number, number]; // [longitude, latitude]  ← GeoJSON order
}

export interface BloodBank {
  id:        string;
  name:      string;
  address:   string;
  phone:     string;
  email:     string;
  district:  string;
  province:  string;
  type:      "Government" | "Private";
  distance:  string;
  hours:     string;
  capacity:  "High" | "Medium" | "Low";
  location?: GeoLocation;   // NEW: present only when admin has set a map pin
  createdAt: string;
  updatedAt: string;
}

export interface Camp {
  id:         string;
  name:       string;
  date:       string;
  time:       string;
  address:    string;
  district:   string;
  province:   string;
  contact:    string;
  organizer:  string;
  capacity:   number;
  registered: number;
  status:     "open" | "full" | "cancelled";
  createdAt:  string;
  updatedAt:  string;
}

export interface BloodStock {
  id:        string;
  bankId:    string;
  bankName:  string;
  district:  string;
  province:  string;
  type:      string;
  component: string;
  units:     number;
  maxUnits:  number;
  status:    "high" | "medium" | "low";
  updatedAt: string;
}

export interface FeedbackEntry {
  id:         string;
  userId:     string;
  userName:   string;
  userEmail:  string;
  rating:     number;
  category:   string;
  message:    string;
  reply:      string;           // admin reply text (empty string = no reply yet)
  repliedAt:  string | null;    // ISO timestamp or null
  createdAt:  string;
}

// Registration details returned by GET /camps/:id/registrants (admin only)
export interface CampRegistrant {
  id:           string;
  userId:       string;
  userName:     string;
  userEmail:    string;
  userPhone?:   string;
  bloodType?:   string;
  registeredAt: string;
}

export const BLOOD_TYPES = ["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"];
export const COMPONENTS  = ["Whole Blood", "Plasma", "Platelets", "RBC"];

// ── Hook ──────────────────────────────────────────────────────────────────────
export function useDB() {
  const [banks,     setBanks]     = useState<BloodBank[]>([]);
  const [camps,     setCamps]     = useState<Camp[]>([]);
  const [stock,     setStock]     = useState<BloodStock[]>([]);
  const [feedbacks, setFeedbacks] = useState<FeedbackEntry[]>([]);

  const mountedRef   = useRef(true);
  const reloadingRef = useRef(false);
  const pendingRef   = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const reload = useCallback(async () => {
    if (reloadingRef.current) {
      pendingRef.current = true;
      return;
    }

    reloadingRef.current = true;
    pendingRef.current   = false;

    try {
      const [banksData, campsData, stockData] = await Promise.all([
        apiFetch<BloodBank[]>("/blood-banks"),
        apiFetch<Camp[]>("/camps"),
        apiFetch<BloodStock[]>("/blood-stock"),
      ]);

      if (!mountedRef.current) return;
      setBanks(banksData);
      setCamps(campsData);
      setStock(stockData);

      const token = tok();
      if (token) {
        apiFetch<FeedbackEntry[]>("/feedback")
          .then(data => { if (mountedRef.current) setFeedbacks(data); })
          .catch(() => {});
      }
    } catch (err) {
      console.error("useDB reload error:", err);
    } finally {
      reloadingRef.current = false;
      if (pendingRef.current && mountedRef.current) {
        pendingRef.current = false;
        setTimeout(() => { if (mountedRef.current) reload(); }, 600);
      }
    }
  }, []);

  useEffect(() => { reload(); }, [reload]);

  // ── Blood Banks ──────────────────────────────────────────────────────────
  async function addBank(
    b: Omit<BloodBank, "id" | "createdAt" | "updatedAt"> & { lat?: number; lng?: number },
    initialStocks: Array<{ type: string; component: string; units: number; maxUnits: number }>
  ): Promise<BloodBank> {
    const created = await apiFetch<BloodBank>("/blood-banks", {
      method: "POST",
      body: JSON.stringify({ ...b, initialStocks }),
    });
    await reload();
    return created;
  }

  // NEW: accepts optional lat/lng so the admin form can send map coordinates
  async function updateBank(
    id: string,
    b: Partial<BloodBank> & { lat?: number; lng?: number }
  ): Promise<void> {
    if (!id) throw new Error("updateBank: id is required");
    await apiFetch<unknown>(`/blood-banks/${id}`, {
      method: "PUT",
      body: JSON.stringify(b),
    });
    await reload();
  }

  async function deleteBank(id: string): Promise<void> {
    if (!id) throw new Error("deleteBank: id is required");
    await apiFetch<unknown>(`/blood-banks/${id}`, { method: "DELETE" });
    await reload();
  }

  // ── Camps ────────────────────────────────────────────────────────────────
  async function addCamp(
    c: Omit<Camp, "id" | "createdAt" | "updatedAt" | "registered">
  ): Promise<Camp> {
    const created = await apiFetch<Camp>("/camps", {
      method: "POST",
      body: JSON.stringify(c),
    });
    await reload();
    return created;
  }

  async function updateCamp(id: string, c: Partial<Camp>): Promise<void> {
    if (!id) throw new Error("updateCamp: id is required");
    await apiFetch<unknown>(`/camps/${id}`, {
      method: "PUT",
      body: JSON.stringify(c),
    });
    await reload();
  }

  async function deleteCamp(id: string): Promise<void> {
    if (!id) throw new Error("deleteCamp: id is required");
    await apiFetch<unknown>(`/camps/${id}`, { method: "DELETE" });
    await reload();
  }

  async function registerForCamp(id: string): Promise<void> {
    if (!id) throw new Error("registerForCamp: id is required");
    await apiFetch<unknown>(`/camps/${id}/register`, { method: "POST" });
    await reload();
  }

  async function getCampRegistrants(campId: string): Promise<CampRegistrant[]> {
    if (!campId) throw new Error("getCampRegistrants: campId is required");
    return apiFetch<CampRegistrant[]>(`/camps/${campId}/registrants`);
  }

  // ── Feedback ─────────────────────────────────────────────────────────────
  async function addFeedback(
    f: Omit<FeedbackEntry, "id" | "createdAt" | "reply" | "repliedAt">
  ): Promise<FeedbackEntry> {
    const created = await apiFetch<FeedbackEntry>("/feedback", {
      method: "POST",
      body: JSON.stringify({
        rating:   f.rating,
        category: f.category,
        message:  f.message,
      }),
    });
    await reload();
    return created;
  }

  // Admin: add or update the reply on a feedback entry
  async function replyToFeedback(id: string, reply: string): Promise<FeedbackEntry> {
    if (!id) throw new Error("replyToFeedback: id is required");
    const updated = await apiFetch<FeedbackEntry>(`/feedback/${id}/reply`, {
      method: "PUT",
      body: JSON.stringify({ reply }),
    });
    // Optimistically patch local state so the UI updates instantly
    setFeedbacks(prev =>
      prev.map(fb => (fb.id === id ? { ...fb, ...updated } : fb))
    );
    return updated;
  }

  // Admin: remove a reply from a feedback entry
  async function deleteFeedbackReply(id: string): Promise<void> {
    if (!id) throw new Error("deleteFeedbackReply: id is required");
    await apiFetch<unknown>(`/feedback/${id}/reply`, { method: "DELETE" });
    // Optimistically clear reply in local state
    setFeedbacks(prev =>
      prev.map(fb =>
        fb.id === id ? { ...fb, reply: "", repliedAt: null } : fb
      )
    );
  }

  // ── Blood Stock ──────────────────────────────────────────────────────────
  async function updateStock(id: string, s: Partial<BloodStock>): Promise<void> {
    if (!id) throw new Error("updateStock: id is required — stock item may be missing _id from API");
    await apiFetch<unknown>(`/blood-stock/${id}`, {
      method: "PUT",
      body: JSON.stringify(s),
    });
    await reload();
  }

  async function addStockEntry(
    entry: Omit<BloodStock, "id" | "updatedAt" | "status">
  ): Promise<void> {
    await apiFetch<unknown>("/blood-stock", {
      method: "POST",
      body: JSON.stringify(entry),
    });
    await reload();
  }

  async function deleteStockEntry(id: string): Promise<void> {
    if (!id) throw new Error("deleteStockEntry: id is required");
    await apiFetch<unknown>(`/blood-stock/${id}`, { method: "DELETE" });
    await reload();
  }

  // ── Export helpers (client-side) ─────────────────────────────────────────
  function exportToCSV(data: object[], filename: string): void {
    if (!data.length) return;
    const keys = Object.keys(data[0]);
    const rows = [
      keys.join(","),
      ...data.map(row =>
        keys.map(k => `"${String((row as Record<string, unknown>)[k] ?? "")}"`).join(",")
      ),
    ];
    const blob = new Blob([rows.join("\n")], { type: "text/csv" });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement("a");
    a.href = url;
    a.download = `${filename}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function exportToPDF(title: string, data: object[]): void {
    const win = window.open("", "_blank");
    if (!win) return;
    const keys = data.length ? Object.keys(data[0]) : [];
    const rows = data
      .map(r =>
        `<tr>${keys
          .map(
            k =>
              `<td style="border:1px solid #eee;padding:8px 12px;font-size:13px">${
                String((r as Record<string, unknown>)[k] ?? "")
              }</td>`
          )
          .join("")}</tr>`
      )
      .join("");
    win.document.write(`<!DOCTYPE html><html><head><title>${title}</title>
      <style>
        body{font-family:sans-serif;padding:32px;color:#111}
        h1{color:#e51d2a;font-size:22px;margin-bottom:4px}
        p.meta{color:#888;font-size:12px;margin-bottom:20px}
        table{width:100%;border-collapse:collapse}
        th{background:#e51d2a;color:white;padding:10px 12px;text-align:left;font-size:13px;font-weight:600}
        tr:nth-child(even){background:#f9f9f9}
        .btn{margin-top:20px;padding:10px 24px;background:#e51d2a;color:white;border:none;border-radius:8px;cursor:pointer;font-size:14px;font-weight:600}
        @media print{.btn{display:none}}
      </style></head><body>
      <h1>${title}</h1>
      <p class="meta">Generated: ${new Date().toLocaleString()} · ${data.length} records</p>
      <table><thead><tr>${keys.map(k => `<th>${k}</th>`).join("")}</tr></thead>
      <tbody>${rows}</tbody></table>
      <button class="btn" onclick="window.print()">Print / Save as PDF</button>
      </body></html>`);
    win.document.close();
  }

  return {
    banks, camps, stock, feedbacks,
    reload,
    addBank,    updateBank,    deleteBank,
    addCamp,    updateCamp,    deleteCamp,    registerForCamp,
    getCampRegistrants,
    addFeedback, replyToFeedback, deleteFeedbackReply,
    updateStock, addStockEntry, deleteStockEntry,
    exportToCSV, exportToPDF,
    BLOOD_TYPES,
    COMPONENTS,
  };
}