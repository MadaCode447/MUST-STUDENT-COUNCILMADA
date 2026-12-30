"use client";

import { useTransition } from "react";
import { toggleMessageReactionAction } from "@/actions/messaging";

type Reaction = { emoji: string; userId: string };
const quickReactions = ["👍", "❤️", "😂", "😮", "😢", "🙏"];

export function MessageBody({ body }: { body: string }) {
  return <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-800">
    {body.split(/(@[\p{L}\p{N}_.-]+)/gu).map((part, index) =>
      part.startsWith("@")
        ? <span key={index} className="font-semibold text-fuchsia-700">{part}</span>
        : <span key={index}>{part}</span>
    )}
  </p>;
}

export function MessageControls({ messageId, body, senderName, reactions, currentUserId }: {
  messageId: string;
  body: string;
  senderName: string;
  reactions: Reaction[];
  currentUserId: string;
}) {
  const [pending, startTransition] = useTransition();
  function reply() {
    window.dispatchEvent(new CustomEvent("must:reply-to-message", {
      detail: { id: messageId, body: body || "Attachment", senderName },
    }));
  }
  function react(emoji: string) {
    const fd = new FormData();
    fd.set("messageId", messageId);
    fd.set("emoji", emoji);
    startTransition(async () => { await toggleMessageReactionAction(fd); });
  }
  const grouped = quickReactions.map(emoji => ({
    emoji,
    count: reactions.filter(item => item.emoji === emoji).length,
    mine: reactions.some(item => item.emoji === emoji && item.userId === currentUserId),
  })).filter(item => item.count > 0);
  return <div className="mt-1 flex flex-wrap items-center gap-1">
    <button type="button" onClick={reply} className="rounded-full px-2 py-1 text-[10px] font-semibold text-slate-500 hover:bg-slate-100 hover:text-fuchsia-700">
      <i className="fa-solid fa-reply mr-1" aria-hidden="true"/>Reply
    </button>
    <span className="flex items-center gap-0.5">
      {quickReactions.map(emoji => <button key={emoji} type="button" disabled={pending} onClick={() => react(emoji)} aria-label={"React " + emoji} className="rounded-full px-1.5 py-1 text-xs hover:bg-white/80 disabled:opacity-50">{emoji}</button>)}
    </span>
    {grouped.map(item => <button key={item.emoji} type="button" disabled={pending} onClick={() => react(item.emoji)} className={"rounded-full border px-2 py-0.5 text-[11px] " + (item.mine ? "border-fuchsia-300 bg-fuchsia-50" : "border-slate-200 bg-white/80")}>{item.emoji} {item.count}</button>)}
  </div>;
}

export function ReplyPreview({ body, senderName, onCancel }: { body: string; senderName: string; onCancel?: () => void }) {
  return <div className="mb-2 flex items-center gap-2 rounded-xl border-l-4 border-fuchsia-500 bg-fuchsia-50 px-3 py-2">
    <div className="min-w-0 flex-1">
      <p className="text-[11px] font-bold text-fuchsia-700">Replying to {senderName}</p>
      <p className="truncate text-xs text-slate-600">{body}</p>
    </div>
    {onCancel && <button type="button" onClick={onCancel} aria-label="Cancel reply" className="grid h-7 w-7 place-items-center rounded-full text-slate-500 hover:bg-white"><i className="fa-solid fa-xmark" aria-hidden="true"/></button>}
  </div>;
}
