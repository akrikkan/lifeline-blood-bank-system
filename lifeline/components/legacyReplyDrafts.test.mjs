import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

const storage = new Map();
let moduleVersion = 0;

function installStorage() {
  globalThis.window = {
    sessionStorage: {
      getItem(key) {
        return storage.has(key) ? storage.get(key) : null;
      },
      setItem(key, value) {
        storage.set(key, value);
      },
      removeItem(key) {
        storage.delete(key);
      },
    },
  };
}

async function loadDrafts() {
  moduleVersion += 1;
  return import(`./legacyReplyDrafts.ts?test=${moduleVersion}`);
}

beforeEach(() => {
  storage.clear();
  installStorage();
});

test("pending drafts and idempotency keys survive switching roots and a module reload", async () => {
  const drafts = await loadDrafts();
  const first = drafts.savePendingLegacyReply("admin:1", "root-a", "reply A");
  const second = drafts.savePendingLegacyReply("admin:1", "root-b", "reply B");

  assert.notEqual(first.key, second.key);
  assert.deepEqual(drafts.getPendingLegacyReply("admin:1", "root-a"), first);
  assert.deepEqual(drafts.getPendingLegacyReply("admin:1", "root-b"), second);

  const reloaded = await loadDrafts();
  assert.deepEqual(reloaded.getPendingLegacyReply("admin:1", "root-a"), first);
  assert.deepEqual(reloaded.getPendingLegacyReply("admin:1", "root-b"), second);
  assert.deepEqual(reloaded.savePendingLegacyReply("admin:1", "root-a", "reply A"), first);
});

test("editing a draft generates a new key and successful clearing only removes the matching root submission", async () => {
  const drafts = await loadDrafts();
  const original = drafts.savePendingLegacyReply("user:1", "root-a", "original");
  const otherRoot = drafts.savePendingLegacyReply("user:1", "root-b", "other");
  const edited = drafts.savePendingLegacyReply("user:1", "root-a", "edited");

  assert.notEqual(edited.key, original.key);
  assert.equal(drafts.clearPendingLegacyReply("user:1", "root-a", original), false);
  assert.deepEqual(drafts.getPendingLegacyReply("user:1", "root-a"), edited);
  assert.equal(drafts.clearPendingLegacyReply("user:1", "root-a", edited), true);
  assert.equal(drafts.getPendingLegacyReply("user:1", "root-a"), null);
  assert.deepEqual(drafts.getPendingLegacyReply("user:1", "root-b"), otherRoot);
});

test("malformed and unavailable session storage do not break draft access", async () => {
  storage.set("lifeline:legacy-reply-drafts:user%3A1", "{invalid");
  const drafts = await loadDrafts();
  assert.equal(drafts.getPendingLegacyReply("user:1", "root-a"), null);

  globalThis.window.sessionStorage = {
    getItem() { throw new Error("storage blocked"); },
    setItem() { throw new Error("storage blocked"); },
    removeItem() { throw new Error("storage blocked"); },
  };
  const pending = drafts.savePendingLegacyReply("user:1", "root-a", "offline draft");
  assert.deepEqual(drafts.getPendingLegacyReply("user:1", "root-a"), pending);
});

test("a storage write failure keeps the latest in-memory draft authoritative", async () => {
  const drafts = await loadDrafts();
  drafts.savePendingLegacyReply("user:2", "root-a", "old draft");
  globalThis.window.sessionStorage.setItem = () => {
    throw new Error("storage full");
  };

  const updated = drafts.savePendingLegacyReply("user:2", "root-a", "latest draft");
  assert.deepEqual(drafts.getPendingLegacyReply("user:2", "root-a"), updated);
});
