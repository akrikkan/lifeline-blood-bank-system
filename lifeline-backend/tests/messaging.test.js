const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const User = require("../src/models/User");
const RealMessageModel = require("../src/models/Message");
const RealNotificationModel = require("../src/models/Notification");
const notificationRouter = require("../src/routes/notifications");
const { createMessagesRouter } = require("../src/routes/messages");

const SECRET = "messaging-test-secret";
const oid = () => new mongoose.Types.ObjectId();

function sameValue(left, right) {
  if (left == null || right == null) return left == null && right == null;
  return String(left) === String(right);
}

function matches(document, filter = {}) {
  return Object.entries(filter).every(([key, expected]) => {
    if (key === "$or") return expected.some(part => matches(document, part));
    const actual = document[key];
    if (expected && typeof expected === "object" && !(expected instanceof mongoose.Types.ObjectId) && !(expected instanceof Date)) {
      if ("$in" in expected) return expected.$in.some(value => sameValue(actual, value));
      if ("$ne" in expected) return !sameValue(actual, expected.$ne);
      if ("$exists" in expected) return (actual !== undefined) === expected.$exists;
    }
    if (expected === null && actual === undefined) return true;
    return sameValue(actual, expected);
  });
}

function makeQuery(items) {
  return {
    sort(order) {
      const [[field, direction]] = Object.entries(order);
      items.sort((a, b) => {
        const left = a[field] == null ? 0 : new Date(a[field]).getTime();
        const right = b[field] == null ? 0 : new Date(b[field]).getTime();
        return (left - right) * direction;
      });
      return this;
    },
    populate() { return this; },
    select() { return this; },
    lean() { return Promise.resolve(items); },
    then(resolve, reject) { return Promise.resolve(items).then(resolve, reject); },
  };
}

function makeSingleQuery(items) {
  return {
    sort(order) {
      items.sort((left, right) => {
        for (const [field, direction] of Object.entries(order)) {
          const leftValue = left[field];
          const rightValue = right[field];
          const comparison =
            leftValue instanceof Date || rightValue instanceof Date
              ? new Date(leftValue).getTime() - new Date(rightValue).getTime()
              : String(leftValue).localeCompare(String(rightValue));
          if (comparison !== 0) return comparison * direction;
        }
        return 0;
      });
      return this;
    },
    then(resolve, reject) {
      return Promise.resolve(items[0] || null).then(resolve, reject);
    },
  };
}

function makeModels() {
  const state = {
    conversations: [],
    messages: [],
    notifications: [],
  };

  const Conversation = {
    async create(data) {
      if (data.creationKey && state.conversations.some(c => c.creationKey === data.creationKey)) {
        throw Object.assign(new Error("duplicate key"), { code: 11000 });
      }
      const now = new Date();
      const document = { _id: oid(), status: "open", lastMessage: null, lastMessageAt: null, createdAt: now, updatedAt: now, ...data };
      state.conversations.push(document);
      return document;
    },
    async findOne(filter) {
      return state.conversations.find(item => matches(item, filter)) || null;
    },
    find(filter) {
      return makeQuery(state.conversations.filter(item => matches(item, filter)));
    },
    async findById(id) {
      return state.conversations.find(item => sameValue(item._id, id)) || null;
    },
    async updateOne(filter, update) {
      const document = state.conversations.find(item => matches(item, filter));
      if (!document) return { matchedCount: 0, modifiedCount: 0 };
      Object.assign(document, update.$set || update);
      return { matchedCount: 1, modifiedCount: 1 };
    },
    async findByIdAndUpdate(id, update) {
      const document = state.conversations.find(item => sameValue(item._id, id));
      if (!document) return null;
      Object.assign(document, update.$set || update);
      return document;
    },
  };

  const Message = {
    async create(data) {
      if (data.idempotencyKey && state.messages.some(m => m.idempotencyKey === data.idempotencyKey)) {
        throw Object.assign(new Error("duplicate key"), { code: 11000 });
      }
      const now = new Date();
      const document = { _id: oid(), createdAt: now, updatedAt: now, ...data };
      state.messages.push(document);
      return document;
    },
    findOne(filter) {
      return makeSingleQuery(state.messages.filter(item => matches(item, filter)));
    },
    async findById(id) {
      return state.messages.find(item => sameValue(item._id, id)) || null;
    },
    find(filter) {
      return makeQuery(state.messages.filter(item => matches(item, filter)));
    },
    async countDocuments(filter) {
      return state.messages.filter(item => matches(item, filter)).length;
    },
    async updateMany(filter, update) {
      const documents = state.messages.filter(item => matches(item, filter));
      for (const document of documents) Object.assign(document, update.$set || update);
      return { matchedCount: documents.length, modifiedCount: documents.length };
    },
    async findByIdAndUpdate(id, update) {
      const document = state.messages.find(item => sameValue(item._id, id));
      if (!document) return null;
      Object.assign(document, update.$set || update);
      return document;
    },
    async findByIdAndDelete(id) {
      const index = state.messages.findIndex(item => sameValue(item._id, id));
      return index < 0 ? null : state.messages.splice(index, 1)[0];
    },
  };

  const Notification = {
    async updateMany(filter, update) {
      const documents = state.notifications.filter(item => matches(item, filter));
      for (const document of documents) Object.assign(document, update.$set || update);
      return { matchedCount: documents.length, modifiedCount: documents.length };
    },
  };

  function notifier(role) {
    return async (userId, subject, message, type, related = {}) => {
      if (role === "admin") {
        related = type || {};
        type = message;
        message = subject;
        subject = userId;
        userId = null;
      }
      const recipientRole = role;
      const existing = state.notifications.find(n =>
        n.recipientRole === recipientRole &&
        sameValue(n.userId, userId) &&
        sameValue(n.relatedMessageId, related.relatedMessageId)
      );
      if (existing) return existing;
      const notification = {
        _id: oid(),
        recipientRole,
        userId,
        subject,
        message,
        type,
        relatedConversationId: related.relatedConversationId,
        relatedMessageId: related.relatedMessageId,
        read: false,
      };
      state.notifications.push(notification);
      return notification;
    };
  }

  return {
    state,
    Conversation,
    Message,
    Notification,
    notifyAdmin: notifier("admin"),
    notifyUser: notifier("user"),
  };
}

const user = { _id: oid(), role: "user", fullName: "Test User", email: "user@example.test" };
const otherUser = { _id: oid(), role: "user", fullName: "Other User", email: "other@example.test" };
const admin = { _id: oid(), role: "admin", fullName: "Test Admin", email: "admin@example.test" };
const users = [user, otherUser, admin];
let originalFindById;
let server;
let baseUrl;
let state;

function tokenFor(account) {
  return jwt.sign({ id: String(account._id) }, SECRET);
}

async function request(path, { method = "GET", as = user, body, headers = {} } = {}) {
  return requestTo(`/api/messages${path}`, { method, as, body, headers });
}

async function requestTo(path, { method = "GET", as = user, body, headers = {} } = {}) {
  return fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(as ? { Authorization: `Bearer ${tokenFor(as)}` } : {}),
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...headers,
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
}

function addLegacyRoot(owner = user) {
  const createdAt = new Date("2025-01-02T03:04:05.000Z");
  const root = {
    _id: oid(),
    fromUserId: owner._id,
    fromName: owner.fullName,
    fromEmail: owner.email,
    subject: "Legacy contact question",
    body: "Original legacy message",
    read: false,
    createdAt,
    updatedAt: createdAt,
  };
  state.messages.push(root);
  return root;
}

test.beforeEach(async () => {
  process.env.JWT_SECRET = SECRET;
  originalFindById = User.findById;
  User.findById = id => ({
    select: async () => users.find(account => sameValue(account._id, id)) || null,
  });

  const models = makeModels();
  state = models.state;
  const app = express();
  app.use(express.json());
  app.use("/api/messages", createMessagesRouter(models));
  app.use("/api/notifications", notificationRouter);
  server = app.listen(0, "127.0.0.1");
  await new Promise(resolve => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.afterEach(async () => {
  User.findById = originalFindById;
  await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
});

test("user creates a conversation, admin replies, and read state stays scoped", async () => {
  const createdResponse = await request("/conversations", {
    method: "POST",
    body: {
      subject: "Camp question",
      body: "Can I register?",
      senderId: String(otherUser._id),
      senderRole: "admin",
    },
    headers: { "Idempotency-Key": "initial-message-1" },
  });
  assert.equal(createdResponse.status, 201);
  const created = await createdResponse.json();
  assert.equal(state.conversations.length, 1);
  assert.equal(state.messages.length, 1);
  assert.equal(created.message.senderId, String(user._id));
  assert.equal(created.message.senderRole, "user");
  assert.equal(created.message.recipientRole, "admin");
  assert.equal(state.notifications.length, 1);
  assert.equal(String(state.notifications[0].relatedConversationId), String(created.conversation._id));
  assert.equal(String(state.notifications[0].relatedMessageId), String(created.message._id));

  const adminInbox = await request("/", { as: admin });
  assert.equal(adminInbox.status, 200);
  assert.equal((await adminInbox.json()).length, 1);

  const adminUnread = await request("/unread-count", { as: admin });
  assert.equal((await adminUnread.json()).count, 1);

  const markedAdmin = await request(`/conversations/${created.conversation._id}/read`, {
    method: "PATCH",
    as: admin,
  });
  assert.equal(markedAdmin.status, 200);
  assert.equal((await markedAdmin.json()).messagesRead, 1);
  assert.equal(state.messages[0].read, true);
  assert.ok(state.messages[0].readAt instanceof Date);
  assert.equal(state.notifications[0].read, true);
  assert.equal((await (await request("/unread-count", { as: admin })).json()).count, 0);

  const replyResponse = await request(`/conversations/${created.conversation._id}/messages`, {
    method: "POST",
    as: admin,
    body: { body: "Yes, registration is open." },
    headers: { "Idempotency-Key": "admin-reply-1" },
  });
  assert.equal(replyResponse.status, 201);
  const reply = await replyResponse.json();
  assert.equal(reply.senderRole, "admin");
  assert.equal(reply.recipientRole, "user");
  assert.equal(String(reply.recipientId), String(user._id));
  assert.equal(state.notifications.length, 2);
  assert.equal(state.notifications[1].recipientRole, "user");
  assert.equal(String(state.notifications[1].userId), String(user._id));
  const adminInboxAfterReply = await request("/", { as: admin });
  assert.equal((await adminInboxAfterReply.json()).length, 1);

  const userUnread = await request("/unread-count");
  assert.equal((await userUnread.json()).count, 1);
  const historyResponse = await request(`/conversations/${created.conversation._id}/messages`);
  assert.equal(historyResponse.status, 200);
  assert.equal((await historyResponse.json()).length, 2);

  const markedUser = await request(`/conversations/${created.conversation._id}/read`, {
    method: "PUT",
  });
  assert.equal(markedUser.status, 200);
  assert.equal((await markedUser.json()).messagesRead, 1);
  assert.equal(state.notifications[1].read, true);
  assert.equal((await (await request("/unread-count")).json()).count, 0);
});

test("users can own multiple conversations and admins can list all conversations", async () => {
  await request("/conversations", {
    method: "POST",
    body: { subject: "First", body: "First request" },
  });
  await request("/conversations", {
    method: "POST",
    body: { subject: "Second", body: "Second request" },
  });
  const otherCreated = await request("/conversations", {
    method: "POST",
    as: otherUser,
    body: { subject: "Other", body: "Other request" },
  });
  assert.equal(otherCreated.status, 201);

  const mine = await request("/conversations");
  assert.equal((await mine.json()).length, 2);
  const others = await request("/conversations", { as: otherUser });
  assert.equal((await others.json()).length, 1);
  const all = await request("/conversations", { as: admin });
  assert.equal((await all.json()).length, 3);
});

test("conversation ownership and admin-only status changes are enforced", async () => {
  const createdResponse = await request("/", {
    method: "POST",
    body: { subject: "Private", body: "Only mine" },
  });
  const created = await createdResponse.json();

  const otherDetails = await request(`/conversations/${created.conversationId}`, { as: otherUser });
  assert.equal(otherDetails.status, 404);
  const otherHistory = await request(`/conversations/${created.conversationId}/messages`, { as: otherUser });
  assert.equal(otherHistory.status, 404);
  const otherReply = await request(`/conversations/${created.conversationId}/messages`, {
    method: "POST",
    as: otherUser,
    body: { body: "Unauthorized" },
  });
  assert.equal(otherReply.status, 404);

  const userClose = await request(`/conversations/${created.conversationId}/status`, {
    method: "PATCH",
    body: { status: "closed" },
  });
  assert.equal(userClose.status, 403);
  const noToken = await request("/", { as: null });
  assert.equal(noToken.status, 401);
});

test("admin can close a conversation and a later message reopens it", async () => {
  const createdResponse = await request("/conversations", {
    method: "POST",
    body: { subject: "Status test", body: "First message" },
  });
  const { conversation } = await createdResponse.json();

  const closed = await request(`/conversations/${conversation._id}/status`, {
    method: "PATCH",
    as: admin,
    body: { status: "closed" },
  });
  assert.equal(closed.status, 200);
  assert.equal((await closed.json()).status, "closed");

  const reopened = await request(`/conversations/${conversation._id}/messages`, {
    method: "POST",
    body: { body: "Following up" },
  });
  assert.equal(reopened.status, 201);
  assert.equal(state.conversations[0].status, "open");
  assert.equal(state.messages.length, 2);
});

test("legacy POST/GET response shape and PATCH/PUT read aliases remain available", async () => {
  const createdResponse = await request("/", {
    method: "POST",
    body: { subject: "Compatibility", body: "Legacy client payload" },
  });
  assert.equal(createdResponse.status, 201);
  const created = await createdResponse.json();
  assert.equal(created.fromName, user.fullName);
  assert.equal(created.fromEmail, user.email);
  assert.equal(created.subject, "Compatibility");
  assert.equal(created.body, "Legacy client payload");
  assert.ok(created.conversationId);

  const inbox = await request("/", { as: admin });
  assert.equal(inbox.status, 200);
  assert.equal((await inbox.json())[0].fromUserId, String(user._id));

  const patchRead = await request(`/${created._id}/read`, { method: "PATCH", as: admin });
  assert.equal(patchRead.status, 200);
  const putRead = await request(`/${created._id}/read`, { method: "PUT", as: admin });
  assert.equal(putRead.status, 200);
});

test("retries with the same idempotency key do not duplicate messages or notifications", async () => {
  const options = {
    method: "POST",
    body: { subject: "Retry-safe", body: "One message" },
    headers: { "Idempotency-Key": "retry-key-1" },
  };
  const first = await request("/conversations", options);
  const retry = await request("/conversations", options);
  assert.equal(first.status, 201);
  assert.equal(retry.status, 201);
  assert.equal(state.conversations.length, 1);
  assert.equal(state.messages.length, 1);
  assert.equal(state.notifications.length, 1);
});

test("admin can reply to a legacy root without changing the root record", async () => {
  const root = addLegacyRoot();
  const originalRoot = { ...root };
  const response = await request(`/legacy/${root._id}/replies`, {
    method: "POST",
    as: admin,
    body: { body: "Admin legacy reply" },
    headers: { "Idempotency-Key": "legacy-admin-reply-1" },
  });

  assert.equal(response.status, 201);
  const reply = await response.json();
  assert.equal(String(reply.legacyThreadId), String(root._id));
  assert.equal(reply.conversationId, null);
  assert.equal(String(reply.senderId), String(admin._id));
  assert.equal(reply.senderRole, "admin");
  assert.equal(String(reply.recipientId), String(user._id));
  assert.equal(reply.recipientRole, "user");
  assert.equal(reply.subject, root.subject);
  assert.deepEqual(root, originalRoot);
  assert.equal(state.conversations.length, 0);
  assert.equal(state.notifications.length, 1);
  assert.equal(state.notifications[0].recipientRole, "user");
  assert.equal(String(state.notifications[0].userId), String(user._id));
  assert.equal(String(state.notifications[0].relatedMessageId), String(reply._id));
  assert.equal(state.notifications[0].relatedConversationId, undefined);

  const historyResponse = await request(`/legacy/${root._id}/thread`, { as: user });
  assert.equal(historyResponse.status, 200);
  const history = await historyResponse.json();
  assert.equal(history.length, 2);
  assert.equal(history[0].senderRole, "user");
  assert.equal(String(history[0].senderId), String(user._id));
  assert.equal(String(history[1].legacyThreadId), String(root._id));
});

test("user can reply in the same legacy thread and admins do not see replies as new contacts", async () => {
  const root = addLegacyRoot();
  const adminReply = await request(`/legacy/${root._id}/replies`, {
    method: "POST",
    as: admin,
    body: { body: "Admin response" },
    headers: { "Idempotency-Key": "legacy-admin-reply-2" },
  });
  assert.equal(adminReply.status, 201);

  const userReply = await request(`/legacy/${root._id}/replies`, {
    method: "POST",
    as: user,
    body: { body: "User follow-up" },
    headers: { "Idempotency-Key": "legacy-user-reply-1" },
  });
  assert.equal(userReply.status, 201);
  const reply = await userReply.json();
  assert.equal(String(reply.legacyThreadId), String(root._id));
  assert.equal(String(reply.senderId), String(user._id));
  assert.equal(reply.senderRole, "user");
  assert.equal(reply.recipientRole, "admin");
  assert.equal(reply.recipientId, null);
  assert.equal(String(reply.fromUserId), String(user._id));

  const history = await (await request(`/legacy/${root._id}/thread`, { as: admin })).json();
  assert.equal(history.length, 3);
  assert.deepEqual(history.map(message => message.body), [
    "Original legacy message",
    "Admin response",
    "User follow-up",
  ]);
  const adminInbox = await (await request("/", { as: admin })).json();
  assert.equal(adminInbox.length, 1);
  assert.equal(String(adminInbox[0]._id), String(root._id));

  const userLegacyList = await (await request("/legacy", { as: user })).json();
  assert.equal(userLegacyList.length, 1);
  const otherUserLegacyList = await (await request("/legacy", { as: otherUser })).json();
  assert.equal(otherUserLegacyList.length, 0);
});

test("legacy thread access is limited to its owner or an admin", async () => {
  const root = addLegacyRoot();
  const unauthenticated = await request(`/legacy/${root._id}/thread`, { as: null });
  assert.equal(unauthenticated.status, 401);
  const history = await request(`/legacy/${root._id}/thread`, { as: otherUser });
  assert.equal(history.status, 404);
  const reply = await request(`/legacy/${root._id}/replies`, {
    method: "POST",
    as: otherUser,
    body: { body: "Unauthorized reply" },
    headers: { "Idempotency-Key": "legacy-other-reply-1" },
  });
  assert.equal(reply.status, 404);
  const read = await request(`/legacy/${root._id}/read`, {
    method: "PATCH",
    as: otherUser,
  });
  assert.equal(read.status, 404);
  assert.equal(state.messages.length, 1);
  assert.equal(state.notifications.length, 0);
});

test("admin cannot open, reply to, or mark read a legacy root with a missing owner", async () => {
  const missingOwner = {
    _id: oid(),
    role: "user",
    fullName: "Missing Owner",
    email: "missing@example.test",
  };
  const root = addLegacyRoot(missingOwner);
  const originalRoot = { ...root };

  const history = await request(`/legacy/${root._id}/thread`, { as: admin });
  assert.equal(history.status, 404);
  const reply = await request(`/legacy/${root._id}/replies`, {
    method: "POST",
    as: admin,
    body: { body: "Reply to orphan" },
    headers: { "Idempotency-Key": "legacy-orphan-reply-1" },
  });
  assert.equal(reply.status, 404);
  const read = await request(`/legacy/${root._id}/read`, {
    method: "PATCH",
    as: admin,
  });
  assert.equal(read.status, 404);
  assert.equal(state.messages.length, 1);
  assert.equal(state.notifications.length, 0);
  assert.deepEqual(root, originalRoot);
});

test("admin cannot use a legacy root owned by an account with the wrong role", async () => {
  const root = addLegacyRoot(admin);
  const history = await request(`/legacy/${root._id}/thread`, { as: admin });
  assert.equal(history.status, 404);
  assert.equal(state.messages.length, 1);
});

test("legacy thread rejects invalid root IDs and missing idempotency keys", async () => {
  const invalidRoot = await request("/legacy/not-an-object-id/thread");
  assert.equal(invalidRoot.status, 404);

  const root = addLegacyRoot();
  const missingKey = await request(`/legacy/${root._id}/replies`, {
    method: "POST",
    body: { body: "Reply without key" },
  });
  assert.equal(missingKey.status, 400);
  assert.deepEqual(root, {
    _id: root._id,
    fromUserId: user._id,
    fromName: user.fullName,
    fromEmail: user.email,
    subject: "Legacy contact question",
    body: "Original legacy message",
    read: false,
    createdAt: new Date("2025-01-02T03:04:05.000Z"),
    updatedAt: new Date("2025-01-02T03:04:05.000Z"),
  });
});

test("legacy reply retries return the same message and do not duplicate notifications", async () => {
  const root = addLegacyRoot();
  const options = {
    method: "POST",
    as: admin,
    body: { body: "Retry-safe legacy reply" },
    headers: { "Idempotency-Key": "legacy-retry-1" },
  };
  const first = await request(`/legacy/${root._id}/replies`, options);
  const retry = await request(`/legacy/${root._id}/replies`, options);
  assert.equal(first.status, 201);
  assert.equal(retry.status, 201);
  assert.equal((await first.json())._id, (await retry.json())._id);
  assert.equal(state.messages.length, 2);
  assert.equal(state.notifications.length, 1);

  const conflictingRetry = await request(`/legacy/${root._id}/replies`, {
    ...options,
    body: { body: "Different content with the same key" },
  });
  assert.equal(conflictingRetry.status, 409);
  assert.equal(state.messages.length, 2);
  assert.equal(state.notifications.length, 1);
});

test("legacy read receipts update only incoming replies and preserve the original root", async () => {
  const root = addLegacyRoot();
  const originalRoot = { ...root };
  const userReply = await request(`/legacy/${root._id}/replies`, {
    method: "POST",
    as: user,
    body: { body: "Please review this follow-up" },
    headers: { "Idempotency-Key": "legacy-read-user-1" },
  });
  assert.equal(userReply.status, 201);
  const firstNotification = { ...state.notifications[0] };
  const adminRead = await request(`/legacy/${root._id}/read`, {
    method: "PATCH",
    as: admin,
  });
  assert.equal(adminRead.status, 200);
  assert.equal((await adminRead.json()).messagesRead, 1);
  assert.equal(state.messages[0].read, originalRoot.read);
  assert.equal(state.messages[0].readAt, originalRoot.readAt);
  assert.equal(state.messages[1].read, true);
  assert.ok(state.messages[1].readAt instanceof Date);
  assert.deepEqual(state.notifications[0], firstNotification);

  const adminReply = await request(`/legacy/${root._id}/replies`, {
    method: "POST",
    as: admin,
    body: { body: "We received your follow-up" },
    headers: { "Idempotency-Key": "legacy-read-admin-1" },
  });
  assert.equal(adminReply.status, 201);
  const secondNotification = { ...state.notifications[1] };
  const userRead = await request(`/legacy/${root._id}/read`, {
    method: "PATCH",
    as: user,
  });
  assert.equal(userRead.status, 200);
  assert.equal((await userRead.json()).messagesRead, 1);
  assert.equal(state.messages[0].read, originalRoot.read);
  assert.equal(state.messages[0].readAt, originalRoot.readAt);
  assert.equal(state.messages[2].read, true);
  assert.ok(state.messages[2].readAt instanceof Date);
  assert.deepEqual(state.notifications[1], secondNotification);
});

test("legacy replies remain isolated from Conversation-based APIs", async () => {
  const root = addLegacyRoot();
  const legacyReply = await request(`/legacy/${root._id}/replies`, {
    method: "POST",
    as: admin,
    body: { body: "Legacy thread reply" },
    headers: { "Idempotency-Key": "legacy-isolation-1" },
  });
  assert.equal(legacyReply.status, 201);
  assert.equal(state.conversations.length, 0);

  const created = await request("/conversations", {
    method: "POST",
    body: { subject: "Separate conversation", body: "New workflow message" },
    headers: { "Idempotency-Key": "conversation-isolation-1" },
  });
  assert.equal(created.status, 201);
  const { conversation } = await created.json();
  assert.equal(state.conversations.length, 1);
  const conversationList = await (await request("/conversations")).json();
  assert.equal(conversationList.length, 1);
  const conversationHistory = await (
    await request(`/conversations/${conversation._id}/messages`)
  ).json();
  assert.equal(conversationHistory.length, 1);
  assert.equal(conversationHistory[0].body, "New workflow message");
});

test("legacy roots with replies cannot be deleted", async () => {
  const root = addLegacyRoot();
  const originalRoot = { ...root };
  const reply = await request(`/legacy/${root._id}/replies`, {
    method: "POST",
    as: admin,
    body: { body: "Keep this root for its reply" },
    headers: { "Idempotency-Key": "legacy-delete-protected-1" },
  });
  assert.equal(reply.status, 201);

  const deletion = await request(`/${root._id}`, {
    method: "DELETE",
    as: admin,
  });
  assert.equal(deletion.status, 409);
  assert.match((await deletion.json()).message, /has replies/);
  assert.deepEqual(root, originalRoot);
  assert.equal(state.messages.length, 2);
});

test("legacy roots without replies and Conversation messages retain existing deletion behavior", async () => {
  const root = addLegacyRoot();
  const legacyDeletion = await request(`/${root._id}`, {
    method: "DELETE",
    as: admin,
  });
  assert.equal(legacyDeletion.status, 200);
  assert.equal(state.messages.length, 0);

  const created = await request("/conversations", {
    method: "POST",
    body: { subject: "Delete compatibility", body: "Conversation message" },
  });
  assert.equal(created.status, 201);
  const createdMessage = (await created.json()).message;
  const conversationDeletion = await request(`/${createdMessage._id}`, {
    method: "DELETE",
    as: admin,
  });
  assert.equal(conversationDeletion.status, 200);
  assert.equal(state.messages.length, 0);
  assert.equal(state.conversations.length, 1);
  assert.equal(state.conversations[0].lastMessage, null);
});

test("reading a message notification reads only its linked received message", async () => {
  const notificationId = oid();
  const messageId = oid();
  const conversationId = oid();
  const notification = {
    _id: notificationId,
    recipientRole: "user",
    userId: user._id,
    type: "message",
    relatedConversationId: conversationId,
    relatedMessageId: messageId,
    read: false,
  };
  const originalFindOneAndUpdate = RealNotificationModel.findOneAndUpdate;
  const originalUpdateMany = RealMessageModel.updateMany;
  let messageFilter;

  RealNotificationModel.findOneAndUpdate = async () => {
    notification.read = true;
    return notification;
  };
  RealMessageModel.updateMany = async filter => {
    messageFilter = filter;
    return { modifiedCount: 1 };
  };

  try {
    const response = await requestTo(`/api/notifications/${notificationId}/read`, {
      method: "PUT",
    });
    assert.equal(response.status, 200);
    assert.deepEqual(messageFilter._id.$in.map(String), [String(messageId)]);
    assert.equal(messageFilter.recipientRole, "user");
    assert.equal(String(messageFilter.recipientId), String(user._id));
    assert.equal(messageFilter.read, false);
  } finally {
    RealNotificationModel.findOneAndUpdate = originalFindOneAndUpdate;
    RealMessageModel.updateMany = originalUpdateMany;
  }
});
