import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

export const runtime = "nodejs";
const MAX_PRESENCE_MS = 12000;

async function conversationAccess(conversationId: string, userId: string) {
  const membership = await db.conversationMember.findFirst({
    where: { conversationId, userId },
    select: { conversationId: true },
  });
  if (!membership) return null;
  const others = await db.conversationMember.findMany({
    where: { conversationId, userId: { not: userId } },
    select: { userId: true },
  });
  const otherIds = others.map(member => member.userId);
  const blocks = await db.userBlock.findMany({
    where: { OR: [
      { blockerId: userId, blockedId: { in: otherIds } },
      { blockerId: { in: otherIds }, blockedId: userId },
    ] },
  });
  if (blocks.length) return null;
  return { otherIds };
}

export async function GET(request: Request) {
  try {
    const user = await requireUser();
    const conversationId = new URL(request.url).searchParams.get("conversationId") || "";
    const access = await conversationAccess(conversationId, user.id);
    if (!access) return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
    const now = new Date();
    const peer = await db.conversationMember.findFirst({
      where: { conversationId, userId: { in: access.otherIds } },
      select: { typingUntil: true, recordingUntil: true },
    });
    await db.conversationMember.updateMany({
      where: { conversationId, userId: user.id },
      data: { lastReadAt: now },
    });
    return NextResponse.json({
      typing: !!peer?.typingUntil && peer.typingUntil > now,
      recording: !!peer?.recordingUntil && peer.recordingUntil > now,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Unable to check chat status." }, { status: 403 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const body = await request.json();
    const conversationId = String(body?.conversationId || "");
    const status = String(body?.status || "");
    if (!["typing", "recording", "idle"].includes(status)) {
      return NextResponse.json({ error: "Invalid status." }, { status: 400 });
    }
    const access = await conversationAccess(conversationId, user.id);
    if (!access) return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
    const until = status === "idle" ? null : new Date(Date.now() + MAX_PRESENCE_MS);
    await db.conversationMember.updateMany({
      where: { conversationId, userId: user.id },
      data: {
        typingUntil: status === "typing" ? until : null,
        recordingUntil: status === "recording" ? until : null,
      },
    });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Unable to update chat status." }, { status: 403 });
  }
}
