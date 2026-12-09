const express = require("express");
const mongoose = require("mongoose");
const Message = require("../models/Message");
const User = require("../models/User");
const Conversation = require("../models/Conversation");
const Notification = require("../models/Notification");
const notifyAdmin = require("../utils/notifyAdmin");
const { notifyUser } = require("../utils/notifyUser");
const { protect, adminOnly } = require("../middleware/auth");

const MAX_SUBJECT_LENGTH = 200;
const MAX_BODY_LENGTH = 5000;

class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function isValidId(id) {
  return mongoose.isObjectIdOrHexString(id);
}

function sameId(left, right) {
  return left != null && right != null && String(left) === String(right);
}

function text(value, field, maxLength) {
  if (typeof value !== "string") {
    throw new RequestError(400, `${field} is required`);
  }
  const result = value.trim();
  if (!result) throw new RequestError(400, `${field} is required`);
  if (result.length > maxLength) {
    throw new RequestError(400, `${field} must be ${maxLength} characters or fewer`);
  }
  return result;
}

function requestKey(req) {
  const key = req.get("Idempotency-Key") || req.body?.idempotencyKey;
  if (key === undefined) return null;
  if (typeof key !== "string" || !/^[A-Za-z0-9._:-]{1,128}$/.test(key)) {
    throw new RequestError(400, "Idempotency-Key must be 1-128 safe characters");
  }
  return key;
}

function requiredRequestKey(req) {
  const key = req.get("Idempotency-Key");
  if (key === undefined) {
    throw new RequestError(400, "Idempotency-Key header is required");
  }
  if (typeof key !== "string" || !/^[A-Za-z0-9._:-]{1,128}$/.test(key)) {
    throw new RequestError(400, "Idempotency-Key must be 1-128 safe characters");
  }
  return key;
}

function duplicateKey(error) {
  return error && error.code === 11000;
}

function sendError(res, error) {
  if (error instanceof RequestError) {
    return res.status(error.status).json({ message: error.message });
  }
  if (error && error.name === "ValidationError") {
    return res.status(400).json({ message: "Invalid message data" });
  }
  console.error("Message API error:", error);
  return res.status(500).json({ message: "Unable to process the message request" });
}

function userOnly(req, res, next) {
  if (req.user?.role !== "user") {
    return res.status(403).json({ message: "User access required" });
  }
  next();
}

function recipientFilter(user) {
  return user.role === "admin"
    ? { recipientRole: "admin", recipientId: null }
    : { recipientRole: "user", recipientId: user._id };
}

function notificationRecipient(user) {
  return user.role === "admin"
    ? { recipientRole: "admin", userId: null }
    : { recipientRole: "user", userId: user._id };
}

function legacyRootFilter(user) {
  const filter = {
    conversationId: null,
    legacyThreadId: null,
  };
  if (user.role === "user") filter.fromUserId = user._id;
  return filter;
}

async function findLegacyRoot(id, user, MessageModel, UserModel) {
  if (!isValidId(id) || !["admin", "user"].includes(user?.role)) {
    throw new RequestError(404, "Legacy message not found");
  }

  const root = await MessageModel.findById(id);
  if (
    !root ||
    root.conversationId != null ||
    root.legacyThreadId != null ||
    !isValidId(root.fromUserId)
  ) {
    throw new RequestError(404, "Legacy message not found");
  }
  const owner = await UserModel.findById(root.fromUserId).select("role");
  if (!owner || owner.role !== "user") {
    throw new RequestError(404, "Legacy message not found");
  }
  if (user.role === "user" && !sameId(root.fromUserId, user._id)) {
    throw new RequestError(404, "Legacy message not found");
  }
  return root;
}

function plainMessage(message) {
  return typeof message.toObject === "function" ? message.toObject() : { ...message };
}

function legacyRootForThread(root) {
  const message = plainMessage(root);
  return {
    ...message,
    senderId: message.senderId || message.fromUserId,
    senderRole: message.senderRole || "user",
    recipientId: message.recipientId ?? null,
    recipientRole: message.recipientRole || "admin",
  };
}

function sameLegacyReply(message, root, user, body) {
  return message &&
    message.conversationId == null &&
    sameId(message.legacyThreadId, root._id) &&
    sameId(message.senderId, user._id) &&
    message.senderRole === user.role &&
    message.body === body;
}

async function ensureLegacyReplyNotification(message, root, notifyAdminFn, notifyUserFn) {
  const preview = message.body.length > 120
    ? `${message.body.slice(0, 120)}…`
    : message.body;

  if (message.senderRole === "user") {
    await notifyAdminFn(
      `New Message from ${message.fromName || root.fromName || "LifeLine user"}`,
      `Subject: "${root.subject}" — "${preview}"`,
      "message",
      { relatedMessageId: message._id }
    );
    return;
  }

  await notifyUserFn(
    root.fromUserId,
    `Admin replied: ${root.subject}`,
    preview,
    "message",
    { relatedMessageId: message._id }
  );
}

async function findOwnedConversation(id, user, ConversationModel) {
  if (!isValidId(id)) throw new RequestError(404, "Conversation not found");
  const conversation = await ConversationModel.findById(id);
  if (!conversation) throw new RequestError(404, "Conversation not found");
  if (user.role !== "admin" && !sameId(conversation.userId, user._id)) {
    throw new RequestError(404, "Conversation not found");
  }
  return conversation;
}

async function createOrGetInitialConversation(user, subject, key, ConversationModel) {
  if (key) {
    const existing = await ConversationModel.findOne({ creationKey: key });
    if (existing) {
      if (!sameId(existing.userId, user._id) || existing.subject !== subject) {
        throw new RequestError(409, "Idempotency-Key was already used for a different request");
      }
      return existing;
    }
  }

  try {
    return await ConversationModel.create({
      userId: user._id,
      subject,
      status: "open",
      ...(key ? { creationKey: key } : {}),
    });
  } catch (error) {
    if (!key || !duplicateKey(error)) throw error;
    const existing = await ConversationModel.findOne({ creationKey: key });
    if (!existing || !sameId(existing.userId, user._id) || existing.subject !== subject) {
      throw new RequestError(409, "Idempotency-Key was already used for a different request");
    }
    return existing;
  }
}

async function updateLastMessage(conversation, message, ConversationModel) {
  await ConversationModel.updateOne(
    { _id: conversation._id },
    {
      $set: {
        lastMessage: message._id,
        lastMessageAt: message.createdAt,
        status: "open",
      },
    }
  );
}

async function ensureMessageNotification(message, conversation, notifyAdminFn, notifyUserFn) {
  const preview = message.body.length > 120
    ? `${message.body.slice(0, 120)}…`
    : message.body;

  if (message.senderRole === "user") {
    await notifyAdminFn(
      `New Message from ${message.fromName || "LifeLine user"}`,
      `Subject: "${conversation.subject}" — "${preview}"`,
      "message",
      {
        relatedConversationId: conversation._id,
        relatedMessageId: message._id,
      }
    );
    return;
  }

  await notifyUserFn(
    conversation.userId,
    `Admin replied: ${conversation.subject}`,
    preview,
    "message",
    {
      relatedConversationId: conversation._id,
      relatedMessageId: message._id,
    }
  );
}

async function saveMessage({
  conversation,
  user,
  body,
  key,
  MessageModel,
  ConversationModel,
  notifyAdminFn,
  notifyUserFn,
}) {
  const existing = key ? await MessageModel.findOne({ idempotencyKey: key }) : null;
  if (existing) {
    if (
      !sameId(existing.senderId, user._id) ||
      !sameId(existing.conversationId, conversation._id) ||
      existing.body !== body
    ) {
      throw new RequestError(409, "Idempotency-Key was already used for a different request");
    }
    await updateLastMessage(conversation, existing, ConversationModel);
    await ensureMessageNotification(existing, conversation, notifyAdminFn, notifyUserFn);
    return existing;
  }

  const messageData = {
    conversationId: conversation._id,
    senderId: user._id,
    senderRole: user.role,
    recipientRole: user.role === "admin" ? "user" : "admin",
    recipientId: user.role === "admin" ? conversation.userId : null,
    fromName: user.fullName,
    fromEmail: user.email,
    subject: conversation.subject,
    body,
    read: false,
    readAt: null,
    ...(user.role === "user" ? { fromUserId: user._id } : {}),
    ...(key ? { idempotencyKey: key } : {}),
  };

  let message;
  try {
    message = await MessageModel.create(messageData);
  } catch (error) {
    if (!key || !duplicateKey(error)) throw error;
    message = await MessageModel.findOne({ idempotencyKey: key });
    if (
      !message ||
      !sameId(message.senderId, user._id) ||
      !sameId(message.conversationId, conversation._id) ||
      message.body !== body
    ) {
      throw new RequestError(409, "Idempotency-Key was already used for a different request");
    }
  }

  await updateLastMessage(conversation, message, ConversationModel);
  await ensureMessageNotification(message, conversation, notifyAdminFn, notifyUserFn);
  return message;
}

async function markConversationRead(conversation, user, MessageModel, NotificationModel) {
  const receivedFilter = {
    conversationId: conversation._id,
    ...recipientFilter(user),
  };
  const received = await MessageModel.find(receivedFilter).select("_id").lean();
  const messageIds = received.map(message => message._id);
  const now = new Date();

  const messagesResult = messageIds.length
    ? await MessageModel.updateMany(
      { ...receivedFilter, read: false },
      { $set: { read: true, readAt: now } }
    )
    : { modifiedCount: 0 };

  const notificationResult = messageIds.length
    ? await NotificationModel.updateMany(
      {
        ...notificationRecipient(user),
        type: "message",
        relatedConversationId: conversation._id,
        relatedMessageId: { $in: messageIds },
        read: false,
      },
      { $set: { read: true } }
    )
    : { modifiedCount: 0 };

  return {
    messagesRead: messagesResult.modifiedCount || 0,
    notificationsRead: notificationResult.modifiedCount || 0,
  };
}

function createMessagesRouter(dependencies = {}) {
  const router = express.Router();
  const MessageModel = dependencies.Message || Message;
  const UserModel = dependencies.User || User;
  const ConversationModel = dependencies.Conversation || Conversation;
  const NotificationModel = dependencies.Notification || Notification;
  const notifyAdminFn = dependencies.notifyAdmin || notifyAdmin;
  const notifyUserFn = dependencies.notifyUser || notifyUser;
  const protectMiddleware = dependencies.protect || protect;
  const adminMiddleware = dependencies.adminOnly || adminOnly;
  const userMiddleware = dependencies.userOnly || userOnly;

  async function createInitial(req, res, legacyResponse) {
    const subject = text(req.body?.subject, "Subject", MAX_SUBJECT_LENGTH);
    const body = text(req.body?.body, "Message", MAX_BODY_LENGTH);
    const key = requestKey(req);
    const conversation = await createOrGetInitialConversation(
      req.user,
      subject,
      key,
      ConversationModel
    );
    const message = await saveMessage({
      conversation,
      user: req.user,
      body,
      key,
      MessageModel,
      ConversationModel,
      notifyAdminFn,
      notifyUserFn,
    });

    return legacyResponse
      ? res.status(201).json(message)
      : res.status(201).json({ conversation, message });
  }

  async function reply(req, res) {
    if (!isValidId(req.params.id)) throw new RequestError(404, "Conversation not found");
    const conversation = await findOwnedConversation(req.params.id, req.user, ConversationModel);
    const body = text(req.body?.body, "Message", MAX_BODY_LENGTH);
    const key = requestKey(req);
    const message = await saveMessage({
      conversation,
      user: req.user,
      body,
      key,
      MessageModel,
      ConversationModel,
      notifyAdminFn,
      notifyUserFn,
    });
    return res.status(201).json(message);
  }

  router.get("/", protectMiddleware, adminMiddleware, async (_req, res) => {
    try {
      const messages = await MessageModel.find({
        $or: [{ recipientRole: "admin" }, { recipientRole: null }],
        legacyThreadId: null,
      }).sort({ createdAt: -1 });
      res.json(messages);
    } catch (error) {
      sendError(res, error);
    }
  });

  // The legacy endpoint keeps returning the original message response shape.
  router.post("/", protectMiddleware, userMiddleware, async (req, res) => {
    try {
      await createInitial(req, res, true);
    } catch (error) {
      sendError(res, error);
    }
  });

  router.post("/conversations", protectMiddleware, userMiddleware, async (req, res) => {
    try {
      await createInitial(req, res, false);
    } catch (error) {
      sendError(res, error);
    }
  });

  router.get("/legacy", protectMiddleware, async (req, res) => {
    try {
      if (!["admin", "user"].includes(req.user?.role)) {
        throw new RequestError(403, "User or admin access required");
      }
      const messages = await MessageModel.find(legacyRootFilter(req.user))
        .sort({ createdAt: -1 });
      res.json(messages);
    } catch (error) {
      sendError(res, error);
    }
  });

  router.get("/legacy/:rootId/thread", protectMiddleware, async (req, res) => {
    try {
      const root = await findLegacyRoot(
        req.params.rootId,
        req.user,
        MessageModel,
        UserModel
      );
      const replies = await MessageModel.find({ legacyThreadId: root._id })
        .sort({ createdAt: 1, _id: 1 });
      const messages = [legacyRootForThread(root), ...replies].sort((left, right) => {
        const timeDifference = new Date(left.createdAt).getTime() -
          new Date(right.createdAt).getTime();
        return timeDifference || String(left._id).localeCompare(String(right._id));
      });
      res.json(messages);
    } catch (error) {
      sendError(res, error);
    }
  });

  router.post("/legacy/:rootId/replies", protectMiddleware, async (req, res) => {
    try {
      const root = await findLegacyRoot(
        req.params.rootId,
        req.user,
        MessageModel,
        UserModel
      );
      const body = text(req.body?.body, "Message", MAX_BODY_LENGTH);
      const key = requiredRequestKey(req);
      let message = await MessageModel.findOne({ idempotencyKey: key });

      if (message && !sameLegacyReply(message, root, req.user, body)) {
        throw new RequestError(409, "Idempotency-Key was already used for a different request");
      }

      if (!message) {
        const isAdmin = req.user.role === "admin";
        const messageData = {
          conversationId: null,
          legacyThreadId: root._id,
          senderId: req.user._id,
          senderRole: req.user.role,
          recipientId: isAdmin ? root.fromUserId : null,
          recipientRole: isAdmin ? "user" : "admin",
          fromName: req.user.fullName,
          fromEmail: req.user.email,
          subject: root.subject,
          body,
          read: false,
          readAt: null,
          idempotencyKey: key,
          ...(!isAdmin ? { fromUserId: req.user._id } : {}),
        };

        try {
          message = await MessageModel.create(messageData);
        } catch (error) {
          if (!duplicateKey(error)) throw error;
          message = await MessageModel.findOne({ idempotencyKey: key });
          if (!sameLegacyReply(message, root, req.user, body)) {
            throw new RequestError(409, "Idempotency-Key was already used for a different request");
          }
        }
      }

      await ensureLegacyReplyNotification(
        message,
        root,
        notifyAdminFn,
        notifyUserFn
      );
      res.status(201).json(message);
    } catch (error) {
      sendError(res, error);
    }
  });

  router.patch("/legacy/:rootId/read", protectMiddleware, async (req, res) => {
    try {
      const root = await findLegacyRoot(
        req.params.rootId,
        req.user,
        MessageModel,
        UserModel
      );
      const receivedFilter = {
        legacyThreadId: root._id,
        ...recipientFilter(req.user),
      };
      const received = await MessageModel.find(receivedFilter).select("_id").lean();
      const messageIds = received.map(message => message._id);
      const now = new Date();
      const messagesResult = messageIds.length
        ? await MessageModel.updateMany(
          { ...receivedFilter, read: false },
          { $set: { read: true, readAt: now } }
        )
        : { modifiedCount: 0 };

      res.json({
        message: "Legacy thread marked as read",
        messagesRead: messagesResult.modifiedCount || 0,
      });
    } catch (error) {
      sendError(res, error);
    }
  });

  router.get("/unread-count", protectMiddleware, async (req, res) => {
    try {
      const count = await MessageModel.countDocuments({
        ...recipientFilter(req.user),
        read: false,
      });
      res.json({ count });
    } catch (error) {
      sendError(res, error);
    }
  });

  router.get("/conversations/unread-count", protectMiddleware, async (req, res) => {
    try {
      const count = await MessageModel.countDocuments({
        ...recipientFilter(req.user),
        read: false,
      });
      res.json({ count });
    } catch (error) {
      sendError(res, error);
    }
  });

  router.get("/conversations", protectMiddleware, async (req, res) => {
    try {
      const filter = req.user.role === "admin" ? {} : { userId: req.user._id };
      const conversations = await ConversationModel.find(filter)
        .sort({ lastMessageAt: -1, updatedAt: -1 })
        .populate("userId", "fullName email")
        .populate("lastMessage", "body senderId senderRole createdAt read");
      res.json(conversations);
    } catch (error) {
      sendError(res, error);
    }
  });

  router.get("/conversations/:id", protectMiddleware, async (req, res) => {
    try {
      const conversation = await findOwnedConversation(
        req.params.id,
        req.user,
        ConversationModel
      );
      await conversation.populate("userId", "fullName email");
      await conversation.populate("lastMessage", "body senderId senderRole createdAt read");
      res.json(conversation);
    } catch (error) {
      sendError(res, error);
    }
  });

  router.get("/conversations/:id/messages", protectMiddleware, async (req, res) => {
    try {
      const conversation = await findOwnedConversation(
        req.params.id,
        req.user,
        ConversationModel
      );
      const messages = await MessageModel.find({ conversationId: conversation._id })
        .sort({ createdAt: 1, _id: 1 });
      res.json(messages);
    } catch (error) {
      sendError(res, error);
    }
  });

  router.post("/conversations/:id/messages", protectMiddleware, async (req, res) => {
    try {
      await reply(req, res);
    } catch (error) {
      sendError(res, error);
    }
  });

  router.patch("/conversations/:id/status", protectMiddleware, adminMiddleware, async (req, res) => {
    try {
      if (!isValidId(req.params.id)) throw new RequestError(404, "Conversation not found");
      const status = req.body?.status;
      if (status !== "open" && status !== "closed") {
        throw new RequestError(400, "Status must be open or closed");
      }
      const conversation = await ConversationModel.findByIdAndUpdate(
        req.params.id,
        { $set: { status } },
        { new: true, runValidators: true }
      );
      if (!conversation) throw new RequestError(404, "Conversation not found");
      res.json(conversation);
    } catch (error) {
      sendError(res, error);
    }
  });

  async function markConversationReadHandler(req, res) {
    try {
      const conversation = await findOwnedConversation(
        req.params.id,
        req.user,
        ConversationModel
      );
      const counts = await markConversationRead(
        conversation,
        req.user,
        MessageModel,
        NotificationModel
      );
      res.json({ message: "Conversation marked as read", ...counts });
    } catch (error) {
      sendError(res, error);
    }
  }

  router.put("/conversations/:id/read", protectMiddleware, markConversationReadHandler);
  router.patch("/conversations/:id/read", protectMiddleware, markConversationReadHandler);

  async function markLegacyMessageRead(req, res) {
    try {
      if (!isValidId(req.params.id)) throw new RequestError(404, "Not found");
      const message = await MessageModel.findByIdAndUpdate(
        req.params.id,
        { $set: { read: true, readAt: new Date() } },
        { new: true }
      );
      if (!message) throw new RequestError(404, "Not found");

      if (message.conversationId) {
        await NotificationModel.updateMany(
          {
            ...notificationRecipient(req.user),
            type: "message",
            relatedConversationId: message.conversationId,
            relatedMessageId: message._id,
            read: false,
          },
          { $set: { read: true } }
        );
      }
      res.json(message);
    } catch (error) {
      sendError(res, error);
    }
  }

  router.put("/:id/read", protectMiddleware, adminMiddleware, markLegacyMessageRead);
  router.patch("/:id/read", protectMiddleware, adminMiddleware, markLegacyMessageRead);

  router.delete("/:id", protectMiddleware, adminMiddleware, async (req, res) => {
    try {
      if (!isValidId(req.params.id)) throw new RequestError(404, "Not found");
      const existing = await MessageModel.findById(req.params.id);
      if (
        existing &&
        existing.conversationId == null &&
        existing.legacyThreadId == null &&
        await MessageModel.countDocuments({ legacyThreadId: existing._id }) > 0
      ) {
        return res.status(409).json({
          message: "Cannot delete a legacy root message that has replies",
        });
      }
      const message = await MessageModel.findByIdAndDelete(req.params.id);
      if (message?.conversationId) {
        const latest = await MessageModel.findOne({
          conversationId: message.conversationId,
        }).sort({ createdAt: -1, _id: -1 });
        await ConversationModel.updateOne(
          { _id: message.conversationId },
          {
            $set: {
              lastMessage: latest?._id || null,
              lastMessageAt: latest?.createdAt || null,
            },
          }
        );
      }
      res.json({ message: "Message deleted" });
    } catch (error) {
      sendError(res, error);
    }
  });

  return router;
}

module.exports = createMessagesRouter();
module.exports.createMessagesRouter = createMessagesRouter;
module.exports.markConversationRead = markConversationRead;
