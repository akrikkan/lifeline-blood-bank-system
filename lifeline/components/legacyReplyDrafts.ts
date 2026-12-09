export interface PendingLegacyReply {
  body: string;
  key: string;
}

type PendingReplyMap = Record<string, PendingLegacyReply>;

const STORAGE_PREFIX = "lifeline:legacy-reply-drafts:";
const memoryFallback = new Map<string, PendingReplyMap>();
const memoryOnlyScopes = new Set<string>();

function storageKey(scope: string): string {
  return `${STORAGE_PREFIX}${encodeURIComponent(scope)}`;
}

function validPendingReplyMap(value: unknown): value is PendingReplyMap {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  return Object.values(value).every(item =>
    !!item &&
    typeof item === "object" &&
    typeof item.body === "string" &&
    typeof item.key === "string" &&
    item.key.length > 0
  );
}

function readPendingMap(scope: string): PendingReplyMap {
  const key = storageKey(scope);
  if (typeof window === "undefined" || memoryOnlyScopes.has(key)) {
    return memoryFallback.get(key) ?? {};
  }
  try {
    const stored = window.sessionStorage.getItem(key);
    if (stored === null) return memoryFallback.get(key) ?? {};
    const parsed: unknown = JSON.parse(stored);
    if (validPendingReplyMap(parsed)) {
      memoryFallback.set(key, parsed);
      return parsed;
    }
    window.sessionStorage.removeItem(key);
  } catch {
    memoryOnlyScopes.add(key);
    return memoryFallback.get(key) ?? {};
  }
  return memoryFallback.get(key) ?? {};
}

function writePendingMap(scope: string, pending: PendingReplyMap): void {
  const key = storageKey(scope);
  memoryFallback.set(key, pending);
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(key, JSON.stringify(pending));
    memoryOnlyScopes.delete(key);
  } catch {
    memoryOnlyScopes.add(key);
    // Keep the draft in memory when browser storage is unavailable or full.
  }
}

function createUniqueKey(pending: PendingReplyMap, rootId: string): string {
  const keys = new Set(Object.values(pending).map(item => item.key));
  let key = "";
  do {
    const randomKey = typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    key = `legacy-${rootId}-${randomKey}`;
  } while (keys.has(key));
  return key;
}

export function getPendingLegacyReply(scope: string, rootId: string): PendingLegacyReply | null {
  return readPendingMap(scope)[rootId] ?? null;
}

export function savePendingLegacyReply(
  scope: string,
  rootId: string,
  body: string
): PendingLegacyReply {
  const pending = readPendingMap(scope);
  const current = pending[rootId];
  if (current?.body === body) return current;

  const submission = { body, key: createUniqueKey(pending, rootId) };
  writePendingMap(scope, { ...pending, [rootId]: submission });
  return submission;
}

export function clearPendingLegacyReply(
  scope: string,
  rootId: string,
  submission: PendingLegacyReply
): boolean {
  const pending = readPendingMap(scope);
  const current = pending[rootId];
  if (!current || current.key !== submission.key || current.body !== submission.body) return false;

  const remaining = { ...pending };
  delete remaining[rootId];
  writePendingMap(scope, remaining);
  return true;
}
