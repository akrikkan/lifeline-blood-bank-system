require("dotenv").config();
const mongoose = require("mongoose");

function isObjectId(value) {
  return value != null &&
    value._bsontype === "ObjectId" &&
    mongoose.isValidObjectId(value);
}

function validateLegacyMessage(message, user) {
  const issues = [];

  if (!isObjectId(message.fromUserId)) issues.push("missing_or_invalid_fromUserId");
  else if (!user) issues.push("user_not_found");
  else if (user.role !== "user") issues.push("sender_role_is_not_user");

  for (const field of ["fromName", "fromEmail", "subject", "body"]) {
    if (typeof message[field] !== "string" || !message[field].trim()) {
      issues.push(`missing_or_invalid_${field}`);
    }
  }

  for (const field of ["createdAt", "updatedAt"]) {
    if (!(message[field] instanceof Date) || Number.isNaN(message[field].getTime())) {
      issues.push(`missing_or_invalid_${field}`);
    }
  }

  if (typeof message.read !== "boolean") issues.push("missing_or_invalid_read");

  return issues;
}

async function run({ dryRun = true, db = mongoose.connection.db } = {}) {
  if (!db) throw new Error("MongoDB connection is required");

  const messages = db.collection("messages");
  const users = db.collection("users");
  const conversations = db.collection("conversations");
  const totalBefore = await messages.countDocuments({});
  const alreadyLinked = await messages.countDocuments({
    conversationId: { $exists: true, $ne: null },
  });
  const candidates = messages.find({
    $or: [{ conversationId: { $exists: false } }, { conversationId: null }],
  });

  const skipped = [];
  let eligible = 0;
  let migrated = 0;

  if (!dryRun) {
    await conversations.createIndex(
      { legacyMessageId: 1 },
      { unique: true, sparse: true }
    );
  }

  for await (const message of candidates) {
    const user = isObjectId(message.fromUserId)
      ? await users.findOne({ _id: message.fromUserId })
      : null;
    const issues = validateLegacyMessage(message, user);

    if (issues.length) {
      skipped.push({ id: String(message._id), reasons: issues });
      continue;
    }

    eligible++;
    if (dryRun) continue;

    const conversationData = {
      userId: message.fromUserId,
      subject: message.subject,
      status: "open",
      lastMessage: message._id,
      lastMessageAt: message.createdAt,
      legacyMessageId: message._id,
      createdAt: message.createdAt,
      updatedAt: message.updatedAt,
    };

    await conversations.updateOne(
      { legacyMessageId: message._id },
      { $setOnInsert: conversationData },
      { upsert: true }
    );

    const conversation = await conversations.findOne({
      legacyMessageId: message._id,
    });
    if (!conversation || String(conversation.userId) !== String(message.fromUserId)) {
      skipped.push({ id: String(message._id), reasons: ["conversation_owner_conflict"] });
      continue;
    }

    const link = await messages.updateOne(
      {
        _id: message._id,
        $or: [{ conversationId: { $exists: false } }, { conversationId: null }],
      },
      {
        $set: {
          conversationId: conversation._id,
          senderId: message.fromUserId,
          senderRole: "user",
          recipientId: null,
          recipientRole: "admin",
          readAt: null,
        },
      }
    );

    if (link.matchedCount === 1 || link.modifiedCount === 1) {
      migrated++;
    } else {
      const current = await messages.findOne({ _id: message._id });
      if (!current || String(current.conversationId) !== String(conversation._id)) {
        skipped.push({ id: String(message._id), reasons: ["message_link_conflict"] });
      }
    }
  }

  const totalAfter = await messages.countDocuments({});
  const linkedAfter = await messages.countDocuments({
    conversationId: { $exists: true, $ne: null },
  });
  const unlinkedAfter = await messages.countDocuments({
    $or: [{ conversationId: { $exists: false } }, { conversationId: null }],
  });

  const report = {
    mode: dryRun ? "dry-run" : "execute",
    totalBefore,
    totalAfter,
    alreadyLinked,
    eligible,
    migrated,
    linkedAfter,
    unlinkedAfter,
    skipped,
    countsPreserved: totalBefore === totalAfter,
  };

  console.log(JSON.stringify(report, null, 2));
  if (!report.countsPreserved) throw new Error("Message count changed during migration");
  return report;
}

async function main() {
  const execute = process.argv.includes("--execute");
  const dryRun = process.argv.includes("--dry-run");
  if (execute && dryRun) throw new Error("Choose either --dry-run or --execute");
  await mongoose.connect(process.env.MONGODB_URI);
  try {
    await run({ dryRun: !execute });
  } finally {
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  main().catch(error => {
    console.error("Message migration failed:", error.message);
    process.exitCode = 1;
  });
}

module.exports = { run, validateLegacyMessage };
