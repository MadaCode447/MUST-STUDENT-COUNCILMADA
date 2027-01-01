import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { sealConversationLiveState } from "@/lib/realtime";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });

  const conversationId = new URL(request.url).searchParams.get("conversationId") || "";
  if (!conversationId || conversationId.length > 100) {
    return NextResponse.json({ error: "Invalid conversation." }, { status: 400 });
  }

  const membership = await db.conversationMember.findFirst({
    where: { conversationId, userId: user.id },
    select: { conversationId: true },
  });
  if (!membership) return NextResponse.json({ error: "Conversation not found." }, { status: 404 });

  const peers = await db.conversationMember.findMany({
    where: { conversationId, userId: { not: user.id } },
    select: { userId: true },
  });
  const peerIds = peers.map((peer) => peer.userId);
  const blocks = await db.userBlock.findMany({
    where: {
      OR: [
        { blockerId: user.id, blockedId: { in: peerIds } },
        { blockerId: { in: peerIds }, blockedId: user.id },
      ],
    },
    select: { id: true },
  });
  if (blocks.length) return NextResponse.json({ error: "Conversation not found." }, { status: 404 });

  try {
    const sealedQuery = await sealConversationLiveState(user.id, conversationId);
    return NextResponse.json(sealedQuery, {
      headers: { "Cache-Control": "private, no-store, max-age=0" },
    });
  } catch {
    return NextResponse.json({ error: "Live chat is temporarily unavailable." }, { status: 503 });
  }
}