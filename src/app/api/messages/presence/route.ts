import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

export const runtime = "nodejs";
const MAX_PRESENCE_MS = 6500;

export async function GET(request: Request) {
  try {
    const user = await requireUser();
    const conversationId = new URL(request.url).searchParams.get("conversationId") || "";
    const membership = await db.conversationMember.findFirst({ where: { conversationId, userId: user.id }, select: { conversationId: true } });
    if (!membership) return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
    const now = new Date();
    const [peer, blocks] = await Promise.all([
      db.conversationMember.findFirst({ where: { conversationId, userId: { not: user.id } }, select: { typingUntil: true, recordingUntil: true } }),
      db.userBlock.findMany({ where: { OR: [{ blockerId: user.id, blockedId: { in: (await db.conversationMember.findMany({ where: { conversationId, userId: { not: user.id } }, select: { userId: true } })).map(x => x.userId } } }, { blockerId: { in: (await db.conversationMember.findMany({ where: { conversationId, userId: { not: user.id } }, select: { userId: true } })).map(x => x.userId) }, blockedId: user.id }] } }),
    ]);
    if (blocks.length) return NextResponse.json({ typing: false, recording: false });
    await db.conversationMember.updateMany({ where: { conversationId, userId: user.id }, data: { lastReadAt: now } });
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
    if (!["typing", "recording", "idle"].includes(status)) return NextResponse.json({ error: "Invalid status." }, { status: 400 });
    const membership = await db.conversationMember.findFirst({ where: { conversationId, userId: user.id }, select: { conversationId: true } });
    if (!membership) return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
    const others = await db.conversationMember.findMany({ where: { conversationId, userId: { not: user.id } }, select: { userId: true } });
    const blocks = await db.userBlock.findMany({ where: { OR: [{ blockerId: user.id, blockedId: { in: others.map(x => x.userId) } }, { blockerId: { in: others.map(x => x.userId) }, blockedId: user.id }] } });
    if (blocks.length) return NextResponse.json({ error: "Messaging is unavailable." }, { status: 403 });
    const until = status === "idle" ? null : new Date(Date.now() + MAX_PRESENCE_MS);
    await db.conversationMember.updateMany({
      where: { conversationId, userId: user.id },
      data: { typingUntil: status === "typing" ? until : null, recordingUntil: status === "recording" ? until : null },
    });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Unable to update chat status." }, { status: 403 });
  }
}
