import "server-only";

import { createRealtime, rawSql, type SealedLiveQuery } from "@neon/realtime/server";

export type ConversationLiveState = {
  id: string;
  messageCount: number;
  reactionCount: number;
  latestMessageAt: string | null;
  peerLastReadAt: string | null;
  peerTypingUntil: string | null;
  peerRecordingUntil: string | null;
};

export function sealConversationLiveState(
  userId: string,
  conversationId: string,
): Promise<SealedLiveQuery<ConversationLiveState>> {
  const secret = process.env.NEON_REALTIME_SECRET;
  if (!secret) throw new Error("Neon Realtime is not configured.");

  const realtime = createRealtime({ secret, db: "neondb" });
  const query = rawSql<ConversationLiveState>(
    `SELECT
      $2::text AS "id",
      (
        SELECT COUNT(*)::int
        FROM "DirectMessage" dm
        WHERE dm."conversationId" = $2
          AND NOT EXISTS (
            SELECT 1 FROM "MessageDeletion" md
            WHERE md."messageId" = dm.id AND md."userId" = $1
          )
      ) AS "messageCount",
      (
        SELECT COUNT(*)::int
        FROM "MessageReaction" mr
        INNER JOIN "DirectMessage" dm ON dm.id = mr."messageId"
        WHERE dm."conversationId" = $2
          AND NOT EXISTS (
            SELECT 1 FROM "MessageDeletion" md
            WHERE md."messageId" = dm.id AND md."userId" = $1
          )
      ) AS "reactionCount",
      (
        SELECT MAX(dm."createdAt")::text
        FROM "DirectMessage" dm
        WHERE dm."conversationId" = $2
          AND NOT EXISTS (
            SELECT 1 FROM "MessageDeletion" md
            WHERE md."messageId" = dm.id AND md."userId" = $1
          )
      ) AS "latestMessageAt",
      (
        SELECT MAX(peer."lastReadAt")::text
        FROM "ConversationMember" peer
        WHERE peer."conversationId" = $2 AND peer."userId" <> $1
      ) AS "peerLastReadAt",
      (
        SELECT MAX(peer."typingUntil")::text
        FROM "ConversationMember" peer
        WHERE peer."conversationId" = $2 AND peer."userId" <> $1
      ) AS "peerTypingUntil",
      (
        SELECT MAX(peer."recordingUntil")::text
        FROM "ConversationMember" peer
        WHERE peer."conversationId" = $2 AND peer."userId" <> $1
      ) AS "peerRecordingUntil"
    WHERE EXISTS (
      SELECT 1 FROM "ConversationMember" mine
      WHERE mine."conversationId" = $2 AND mine."userId" = $1
    )
    AND NOT EXISTS (
      SELECT 1
      FROM "ConversationMember" peer
      INNER JOIN "UserBlock" block
        ON (block."blockerId" = $1 AND block."blockedId" = peer."userId")
        OR (block."blockerId" = peer."userId" AND block."blockedId" = $1)
      WHERE peer."conversationId" = $2 AND peer."userId" <> $1
    )`,
    [userId, conversationId],
  );

  return realtime.seal({ query });
}