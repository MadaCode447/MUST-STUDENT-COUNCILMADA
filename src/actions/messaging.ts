"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";

function back(path: string, key: "ok" | "error", message: string): never {
  redirect(path + "?" + key + "=" + encodeURIComponent(message));
}

export async function sendMessageRequestAction(fd: FormData) {
  const user = await requireUser();
  const parsed = z.object({
    recipientId: z.string().min(1).max(100),
    introduction: z.string().trim().min(5).max(500),
  }).safeParse(Object.fromEntries(fd));
  if (!parsed.success) back("/students", "error", "Write a short introduction (5–500 characters).");
  if (parsed.data.recipientId === user.id) back("/students", "error", "You cannot message your own account.");
  if (!rateLimit("message-request:" + user.id, 20, 60 * 60_000)) back("/students", "error", "You have sent too many requests. Try again later.");

  const recipient = await db.user.findFirst({
    where: { id: parsed.data.recipientId, role: "STUDENT", isActive: true },
    select: { id: true },
  });
  if (!recipient) back("/students", "error", "That student account is unavailable.");
  const [preference, blockedByRecipient, blockedBySender, existingConversation] = await Promise.all([
    db.studentMessagingPreference.findUnique({ where: { userId: recipient.id } }),
    db.userBlock.findUnique({ where: { blockerId_blockedId: { blockerId: recipient.id, blockedId: user.id } } }),
    db.userBlock.findUnique({ where: { blockerId_blockedId: { blockerId: user.id, blockedId: recipient.id } } }),
    db.conversation.findFirst({ where: { members: { some: { userId: user.id } }, AND: { members: { some: { userId: recipient.id } } } }, select: { id: true } }),
  ]);
  if (blockedByRecipient || blockedBySender) back("/students", "error", "You cannot contact this student.");
  if (existingConversation) back("/messages/" + existingConversation.id, "error", "You already have a conversation with this student.");

  if (preference?.allowMessagesFromEveryone) {
    const conversation = await db.$transaction(async (tx) => {
      const created = await tx.conversation.create({ data: {} });
      await tx.conversationMember.createMany({ data: [{ conversationId: created.id, userId: user.id }, { conversationId: created.id, userId: recipient.id }] });
      await tx.directMessage.create({ data: { conversationId: created.id, senderId: user.id, body: parsed.data.introduction } });
      await tx.notification.create({ data: { userId: recipient.id, title: "New message", body: user.name + " sent you a message.", link: "/messages/" + created.id } });
      return created;
    });
    revalidatePath("/messages");
    back("/messages/" + conversation.id, "ok", "Your message has been sent.");
  }

  await db.messageRequest.upsert({
    where: { senderId_recipientId: { senderId: user.id, recipientId: recipient.id } },
    create: { senderId: user.id, recipientId: recipient.id, introduction: parsed.data.introduction },
    update: { introduction: parsed.data.introduction, status: "PENDING" },
  });
  await db.notification.create({ data: { userId: recipient.id, title: "New message request", body: user.name + " wants to connect with you.", link: "/messages/requests" } });
  revalidatePath("/messages/requests");
  back("/students", "ok", "Message request sent. You can chat once the student accepts.");
}

export async function respondToMessageRequestAction(fd: FormData) {
  const user = await requireUser();
  const requestId = String(fd.get("requestId") ?? "");
  const decision = String(fd.get("decision") ?? "");
  if (!requestId || !["accept", "decline"].includes(decision)) back("/messages/requests", "error", "Invalid request.");
  const request = await db.messageRequest.findFirst({ where: { id: requestId, recipientId: user.id, status: "PENDING" } });
  if (!request) back("/messages/requests", "error", "This request is no longer available.");
  if (decision === "decline") {
    await db.messageRequest.update({ where: { id: request.id }, data: { status: "DECLINED" } });
    revalidatePath("/messages/requests");
    back("/messages/requests", "ok", "Request declined.");
  }
  const [blockedA, blockedB] = await Promise.all([
    db.userBlock.findUnique({ where: { blockerId_blockedId: { blockerId: user.id, blockedId: request.senderId } } }),
    db.userBlock.findUnique({ where: { blockerId_blockedId: { blockerId: request.senderId, blockedId: user.id } } }),
  ]);
  if (blockedA || blockedB) back("/messages/requests", "error", "This request cannot be accepted.");
  const conversation = await db.$transaction(async (tx) => {
    const claimed = await tx.messageRequest.updateMany({ where: { id: request.id, recipientId: user.id, status: "PENDING" }, data: { status: "ACCEPTED" } });
    if (claimed.count !== 1) throw new Error("This request has already been handled.");
    const created = await tx.conversation.create({ data: { requestId: request.id } });
    await tx.conversationMember.createMany({ data: [{ conversationId: created.id, userId: user.id }, { conversationId: created.id, userId: request.senderId }] });
    await tx.directMessage.create({ data: { conversationId: created.id, senderId: request.senderId, body: request.introduction } });
    await tx.notification.create({ data: { userId: request.senderId, title: "Message request accepted", body: user.name + " accepted your request.", link: "/messages/" + created.id } });
    return created;
  });
  revalidatePath("/messages");
  revalidatePath("/messages/requests");
  back("/messages/" + conversation.id, "ok", "Request accepted. You can now chat.");
}

export async function sendDirectMessageAction(fd: FormData) {
  const user = await requireUser();
  const parsed = z.object({ conversationId: z.string().min(1), body: z.string().trim().min(1).max(4000), replyToId: z.string().max(100).optional() }).safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: "Messages must be between 1 and 4,000 characters." };
  if (!rateLimit("direct-message:" + user.id, 60, 60_000)) return { error: "You are sending messages too quickly." };
  const membership = await db.conversationMember.findFirst({
    where: { conversationId: parsed.data.conversationId, userId: user.id },
    select: { conversationId: true },
  });
  if (!membership) return { error: "Conversation not found." };
  if (parsed.data.replyToId) {
    const original = await db.directMessage.findFirst({ where: { id: parsed.data.replyToId, conversationId: membership.conversationId }, select: { id: true } });
    if (!original) return { error: "The message you are replying to is no longer available." };
  }
  const otherMembers = await db.conversationMember.findMany({ where: { conversationId: membership.conversationId, userId: { not: user.id } }, select: { userId: true } });
  const otherIds = otherMembers.map((m) => m.userId);
  const blocks = await db.userBlock.findMany({ where: { OR: [{ blockerId: user.id, blockedId: { in: otherIds } }, { blockerId: { in: otherIds }, blockedId: user.id }] } });
  if (blocks.length) return { error: "Messaging is unavailable in this conversation." };
  await db.directMessage.create({ data: { conversationId: membership.conversationId, senderId: user.id, body: parsed.data.body, replyToId: parsed.data.replyToId || null } });
  await db.conversationMember.updateMany({ where: { conversationId: membership.conversationId, userId: user.id }, data: { lastReadAt: new Date() } });
  revalidatePath("/messages");
  revalidatePath("/messages/" + membership.conversationId);
  return { success: true };
}


export async function sendDirectMediaMessageAction(fd: FormData) {
  const user = await requireUser();
  const parsed = z.object({
    conversationId: z.string().min(1).max(100),
    mediaUrl: z.string().url().max(2048),
    mediaType: z.enum(["image", "video", "audio", "file"]),
    mediaName: z.string().trim().min(1).max(180),
    mediaSize: z.coerce.number().int().positive().max(45 * 1024 * 1024),
    body: z.string().trim().max(1000).optional(),
    replyToId: z.string().max(100).optional(),
  }).safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: "The attachment details are invalid." };
  if (!rateLimit("direct-media-message:" + user.id, 20, 60_000)) return { error: "You are sending attachments too quickly." };
  const membership = await db.conversationMember.findFirst({ where: { conversationId: parsed.data.conversationId, userId: user.id }, select: { conversationId: true } });
  if (!membership) return { error: "Conversation not found." };
  if (parsed.data.replyToId) {
    const original = await db.directMessage.findFirst({ where: { id: parsed.data.replyToId, conversationId: membership.conversationId }, select: { id: true } });
    if (!original) return { error: "The message you are replying to is no longer available." };
  }
  const otherMembers = await db.conversationMember.findMany({ where: { conversationId: membership.conversationId, userId: { not: user.id } }, select: { userId: true } });
  const otherIds = otherMembers.map((m) => m.userId);
  const blocks = await db.userBlock.findMany({ where: { OR: [{ blockerId: user.id, blockedId: { in: otherIds } }, { blockerId: { in: otherIds }, blockedId: user.id }] } });
  if (blocks.length) return { error: "Messaging is unavailable in this conversation." };
  const url = new URL(parsed.data.mediaUrl);
  const storageBase = process.env.S3_PUBLIC_URL ? new URL(process.env.S3_PUBLIC_URL) : null;
  const expectedPath = storageBase ? storageBase.pathname.replace(/\/$/, "") + "/message-attachments/" : "";
  if (url.protocol !== "https:" || !storageBase || url.origin !== storageBase.origin || !url.pathname.startsWith(expectedPath)) {
    return { error: "The uploaded attachment could not be verified." };
  }
  await db.directMessage.create({ data: {
    conversationId: membership.conversationId, senderId: user.id, body: parsed.data.body || "",
    mediaUrl: parsed.data.mediaUrl, mediaType: parsed.data.mediaType, mediaName: parsed.data.mediaName, mediaSize: parsed.data.mediaSize, replyToId: parsed.data.replyToId || null,
  }});
  await db.conversationMember.updateMany({ where: { conversationId: membership.conversationId, userId: user.id }, data: { lastReadAt: new Date() } });
  revalidatePath("/messages");
  revalidatePath("/messages/" + membership.conversationId);
  return { success: true };
}

export async function saveMessagingPreferencesAction(fd: FormData) {
  const user = await requireUser();
  const discoverable = fd.get("discoverable") === "on";
  const allowMessagesFromEveryone = fd.get("allowMessagesFromEveryone") === "on";
  await db.studentMessagingPreference.upsert({
    where: { userId: user.id },
    create: { userId: user.id, discoverable, allowMessagesFromEveryone },
    update: { discoverable, allowMessagesFromEveryone },
  });
  revalidatePath("/students");
  revalidatePath("/messages/settings");
  back("/messages/settings", "ok", "Your privacy settings have been saved.");
}

export async function blockStudentAction(fd: FormData) {
  const user = await requireUser();
  const blockedId = String(fd.get("blockedId") ?? "");
  if (!blockedId || blockedId === user.id) back("/messages", "error", "Invalid account.");
  await db.userBlock.upsert({
    where: { blockerId_blockedId: { blockerId: user.id, blockedId } },
    create: { blockerId: user.id, blockedId },
    update: {},
  });
  revalidatePath("/students");
  revalidatePath("/messages");
  back("/messages", "ok", "This student has been blocked. They cannot message you.");
}

export async function reportStudentAction(fd: FormData) {
  const user = await requireUser();
  const parsed = z.object({
    reportedUserId: z.string().min(1),
    conversationId: z.string().optional(),
    reason: z.string().trim().min(3).max(120),
    details: z.string().trim().max(2000).optional(),
  }).safeParse(Object.fromEntries(fd));
  if (!parsed.success || parsed.data.reportedUserId === user.id) back("/messages", "error", "Please provide a valid report.");
  if (parsed.data.conversationId) {
    const member = await db.conversationMember.findFirst({ where: { conversationId: parsed.data.conversationId, userId: user.id } });
    if (!member) back("/messages", "error", "Conversation not found.");
  }
  await db.messageReport.create({ data: { reporterId: user.id, reportedUserId: parsed.data.reportedUserId, conversationId: parsed.data.conversationId || null, reason: parsed.data.reason, details: parsed.data.details || "" } });
  back(parsed.data.conversationId ? "/messages/" + parsed.data.conversationId : "/students", "ok", "Report submitted to the Student Council for review.");
}


export async function unblockStudentAction(fd: FormData) {
  const user = await requireUser();
  const blockedId = String(fd.get("blockedId") ?? "");
  const returnTo = String(fd.get("returnTo") ?? "/messages/settings");
  if (!blockedId || blockedId === user.id) back("/messages/settings", "error", "Invalid account.");
  const safeReturnTo = returnTo === "/messages/settings" || /^\/messages\/[a-zA-Z0-9_-]+$/.test(returnTo)
    ? returnTo
    : "/messages/settings";
  const result = await db.userBlock.deleteMany({ where: { blockerId: user.id, blockedId } });
  if (result.count === 0) back(safeReturnTo, "error", "This student is not on your blocked list.");
  revalidatePath("/students");
  revalidatePath("/messages");
  revalidatePath("/messages/settings");
  revalidatePath(safeReturnTo);
  back(safeReturnTo, "ok", "Student unblocked. You can message each other again, subject to their privacy settings.");
}


export async function toggleMessageReactionAction(fd: FormData) {
  const user = await requireUser();
  const parsed = z.object({ messageId: z.string().min(1).max(100), emoji: z.string().min(1).max(16) }).safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: "Invalid reaction." };
  const message = await db.directMessage.findUnique({ where: { id: parsed.data.messageId }, select: { id: true, conversationId: true } });
  if (!message) return { error: "Message not found." };
  const member = await db.conversationMember.findFirst({ where: { conversationId: message.conversationId, userId: user.id }, select: { id: true } });
  if (!member) return { error: "Conversation not found." };
  const existing = await db.messageReaction.findUnique({ where: { messageId_userId_emoji: { messageId: message.id, userId: user.id, emoji: parsed.data.emoji } } });
  if (existing) await db.messageReaction.delete({ where: { id: existing.id } });
  else await db.messageReaction.create({ data: { messageId: message.id, userId: user.id, emoji: parsed.data.emoji } });
  revalidatePath("/messages/" + message.conversationId);
  return { success: true };
}

export async function saveStudentNicknameAction(fd: FormData) {
  const user = await requireUser();
  const parsed = z.object({ studentId: z.string().min(1).max(100), nickname: z.string().trim().min(1).max(60), returnTo: z.string().optional() }).safeParse(Object.fromEntries(fd));
  const returnTo = parsed.success && parsed.data.returnTo?.startsWith("/") && !parsed.data.returnTo.startsWith("//") ? parsed.data.returnTo : "/students/saved";
  if (!parsed.success || parsed.data.studentId === user.id) back(returnTo, "error", "Enter a nickname of up to 60 characters.");
  const student = await db.user.findFirst({ where: { id: parsed.data.studentId, role: "STUDENT", isActive: true }, select: { id: true } });
  if (!student) back(returnTo, "error", "That student account is unavailable.");
  const preference = await db.studentMessagingPreference.findUnique({ where: { userId: student.id }, select: { discoverable: true } });
  if (preference?.discoverable === false) back(returnTo, "error", "This student is not available in the directory.");
  await db.savedStudent.upsert({ where: { ownerId_studentId: { ownerId: user.id, studentId: student.id } }, create: { ownerId: user.id, studentId: student.id, nickname: parsed.data.nickname }, update: { nickname: parsed.data.nickname } });
  revalidatePath("/students"); revalidatePath("/students/saved"); revalidatePath("/messages"); revalidatePath(returnTo);
  back(returnTo, "ok", "Your private nickname has been saved.");
}

export async function removeSavedStudentNicknameAction(fd: FormData) {
  const user = await requireUser();
  const studentId = String(fd.get("studentId") ?? "");
  if (!studentId || studentId.length > 100) back("/students/saved", "error", "Invalid saved student.");
  await db.savedStudent.deleteMany({ where: { ownerId: user.id, studentId } });
  revalidatePath("/students"); revalidatePath("/students/saved"); revalidatePath("/messages"); revalidatePath("/messages/" + String(fd.get("conversationId") ?? ""));
  back("/students/saved", "ok", "Student removed from your saved list.");
}

/** Delete a message from this user's view, or permanently for everyone if they sent it. */
export async function deleteDirectMessageAction(fd: FormData) {
  const user = await requireUser();
  const parsed = z.object({
    messageId: z.string().min(1).max(100),
    mode: z.enum(["me", "everyone"]),
  }).safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: "Invalid delete request." };
  const message = await db.directMessage.findUnique({
    where: { id: parsed.data.messageId },
    select: { id: true, senderId: true, conversationId: true },
  });
  if (!message) return { error: "Message not found." };
  const member = await db.conversationMember.findFirst({
    where: { conversationId: message.conversationId, userId: user.id },
    select: { id: true },
  });
  if (!member) return { error: "Conversation not found." };

  if (parsed.data.mode === "everyone") {
    if (message.senderId !== user.id) return { error: "You can only delete your own messages for everyone." };
    await db.directMessage.deleteMany({
      where: { id: message.id, conversationId: message.conversationId, senderId: user.id },
    });
  } else {
    await db.messageDeletion.upsert({
      where: { messageId_userId: { messageId: message.id, userId: user.id } },
      create: { messageId: message.id, userId: user.id },
      update: {},
    });
  }
  revalidatePath("/messages");
  revalidatePath("/messages/" + message.conversationId);
  return { success: true };
}

/** Clear only this member's view. The other participant's history is preserved. */
export async function clearConversationForMeAction(fd: FormData) {
  const user = await requireUser();
  const conversationId = String(fd.get("conversationId") ?? "");
  if (!conversationId || conversationId.length > 100) return { error: "Invalid conversation." };
  const member = await db.conversationMember.findFirst({
    where: { conversationId, userId: user.id },
    select: { id: true },
  });
  if (!member) return { error: "Conversation not found." };
  const messages = await db.directMessage.findMany({
    where: { conversationId, deletions: { none: { userId: user.id } } },
    select: { id: true },
  });
  if (messages.length) {
    await db.messageDeletion.createMany({
      data: messages.map(message => ({ messageId: message.id, userId: user.id })),
      skipDuplicates: true,
    });
  }
  revalidatePath("/messages");
  revalidatePath("/messages/" + conversationId);
  return { success: true };
}
