"use client";

import { createRealtimeClient, type SealedLiveQuery } from "@neon/realtime/client";
import { RealtimeProvider, useLiveQuery } from "@neon/realtime-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

type ConversationLiveState = {
  id: string;
  messageCount: number;
  reactionCount: number;
  latestMessageAt: string | null;
  peerLastReadAt: string | null;
  peerTypingUntil: string | null;
  peerRecordingUntil: string | null;
};

type Presence = { typing: boolean; recording: boolean };
type Props = {
  conversationId: string;
  onPresenceChange: (presence: Presence) => void;
};

type LiveClient = ReturnType<typeof createRealtimeClient>;
let browserClient: LiveClient | null = null;

function LiveQueryWatcher({ conversationId, onPresenceChange }: Props) {
  const router = useRouter();
  const [sealedQuery, setSealedQuery] = useState<SealedLiveQuery<ConversationLiveState> | null>(null);
  const fetchSealedQuery = useCallback(async () => {
    const response = await fetch(
      "/api/messages/live?conversationId=" + encodeURIComponent(conversationId),
      { cache: "no-store" },
    );
    if (!response.ok) throw new Error("Could not authorize the live conversation.");
    return (await response.json()) as SealedLiveQuery<ConversationLiveState>;
  }, [conversationId]);

  useEffect(() => {
    let active = true;
    setSealedQuery(null);
    void fetchSealedQuery().then(
      (query) => { if (active) setSealedQuery(query); },
      () => { if (active) onPresenceChange({ typing: false, recording: false }); },
    );
    return () => { active = false; };
  }, [fetchSealedQuery, onPresenceChange]);

  const refreshQuery = useCallback(() => fetchSealedQuery(), [fetchSealedQuery]);
  const refreshContent = useCallback(() => router.refresh(), [router]);

  if (!sealedQuery) return null;
  return (
    <LiveSubscription
      sealedQuery={sealedQuery}
      refreshQuery={refreshQuery}
      onPresenceChange={onPresenceChange}
      onContentChange={refreshContent}
    />
  );
}

function LiveSubscription({
  sealedQuery,
  refreshQuery,
  onPresenceChange,
  onContentChange,
}: {
  sealedQuery: SealedLiveQuery<ConversationLiveState>;
  refreshQuery: () => Promise<SealedLiveQuery<ConversationLiveState>>;
  onPresenceChange: (presence: Presence) => void;
  onContentChange: () => void;
}) {
  const { data } = useLiveQuery(sealedQuery, { refreshQuery });
  const previousContent = useRef<string | null>(null);

  useEffect(() => {
    if (data === undefined) return;
    const row = data[0];
    if (!row) {
      onPresenceChange({ typing: false, recording: false });
      if (previousContent.current !== null && previousContent.current !== "no-access") {
        previousContent.current = "no-access";
        onContentChange();
      }
      return;
    }

    const now = Date.now();
    onPresenceChange({
      typing: !!row.peerTypingUntil && Date.parse(row.peerTypingUntil) > now,
      recording: !!row.peerRecordingUntil && Date.parse(row.peerRecordingUntil) > now,
    });

    const contentSignature = JSON.stringify([
      row.messageCount,
      row.reactionCount,
      row.latestMessageAt,
      row.peerLastReadAt,
    ]);
    if (previousContent.current !== null && previousContent.current !== contentSignature) {
      onContentChange();
    }
    previousContent.current = contentSignature;
  }, [data, onPresenceChange, onContentChange]);

  return null;
}

export function ChatRealtimeSync({ conversationId, onPresenceChange }: Props) {
  const [client, setClient] = useState<LiveClient | null>(null);

  useEffect(() => {
    const url = process.env.NEXT_PUBLIC_NEON_REALTIME_URL;
    if (!url) return;
    if (!browserClient) browserClient = createRealtimeClient({ url });
    setClient(browserClient);
  }, []);

  if (!client) return null;
  return (
    <RealtimeProvider client={client}>
      <LiveQueryWatcher conversationId={conversationId} onPresenceChange={onPresenceChange} />
    </RealtimeProvider>
  );
}