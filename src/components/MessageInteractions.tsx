"use client";

import { useRef, useState, useTransition, type ReactNode } from "react";
import { toggleMessageReactionAction } from "@/actions/messaging";

type Reaction = { emoji: string; userId: string };
const quickReactions = ["👍", "❤️", "😂", "😮", "😢", "🙏"];

export function MessageBody({ body }: { body: string }) {
  return <span className="whitespace-pre-wrap break-words text-[15px] leading-[1.35] text-slate-900">
    {body.split(/(@[\\p{L}\\p{N}_.-]+)/gu).map((part, index) =>
      part.startsWith("@")
        ? <span key={index} className="font-semibold text-[#0866ff]">{part}</span>
        : <span key={index}>{part}</span>
    )}
  </span>;
}

export function MessageControls({ messageId, body, senderName, reactions, currentUserId, children, className = "", bubbleClassName = "" }: {
  messageId: string;
  body: string;
  senderName: string;
  reactions: Reaction[];
  currentUserId: string;
  children?: ReactNode;
  className?: string;
  bubbleClassName?: string;
}) {
  const [pending, startTransition] = useTransition();
  const [pickerOpen, setPickerOpen] = useState(false);
  const pressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  function openPicker() { setPickerOpen(true); }
  function startLongPress() {
    if (pressTimer.current) clearTimeout(pressTimer.current);
    pressTimer.current = setTimeout(openPicker, 450);
  }
  function clearLongPress() {
    if (pressTimer.current) clearTimeout(pressTimer.current);
    pressTimer.current = null;
  }
  function reply() {
    window.dispatchEvent(new CustomEvent("must:reply-to-message", {
      detail: { id: messageId, body: body || "Attachment", senderName },
    }));
    setPickerOpen(false);
  }
  function react(emoji: string) {
    const fd = new FormData();
    fd.set("messageId", messageId);
    fd.set("emoji", emoji);
    setPickerOpen(false);
    startTransition(async () => { await toggleMessageReactionAction(fd); });
  }
  const grouped = quickReactions.map(emoji => ({
    emoji,
    count: reactions.filter(item => item.emoji === emoji).length,
    mine: reactions.some(item => item.emoji === emoji && item.userId === currentUserId),
  })).filter(item => item.count > 0);
  return <div className={"relative min-w-0 group/message " + className}
    onTouchStart={startLongPress}
    onTouchEnd={clearLongPress}
    onTouchMove={clearLongPress}
    onContextMenu={event => { event.preventDefault(); openPicker(); }}>
    <div className={bubbleClassName}>{children}</div>
    <div className="pointer-events-none absolute -top-10 left-0 z-20 flex max-w-[min(90vw,320px)] items-center gap-1 rounded-full border border-[#e4e6eb] bg-white px-2 py-1 shadow-lg opacity-0 transition-opacity group-hover/message:pointer-events-auto group-hover/message:opacity-100 group-focus-within/message:pointer-events-auto group-focus-within/message:opacity-100">
      {quickReactions.slice(0, 3).map(emoji => <button key={emoji} type="button" disabled={pending} onClick={() => react(emoji)} aria-label={"React " + emoji} className="rounded-full p-1 text-lg hover:scale-125 disabled:opacity-50">{emoji}</button>)}
      <button type="button" onClick={reply} className="rounded-full px-2 py-1 text-[11px] font-semibold text-[#0866ff] hover:bg-[#e7f3ff]"><i className="fa-solid fa-reply mr-1" aria-hidden="true"/>Reply</button>
      <button type="button" onClick={openPicker} aria-label="More reactions" className="grid h-7 w-7 place-items-center rounded-full text-slate-500 hover:bg-slate-100"><i className="fa-solid fa-ellipsis" aria-hidden="true"/></button>
    </div>
    {pickerOpen && <div className="absolute bottom-full left-0 z-30 mb-2 flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2 py-1.5 shadow-xl">
      {quickReactions.map(emoji => <button key={emoji} type="button" disabled={pending} onClick={() => react(emoji)} aria-label={"React " + emoji} className="rounded-full p-1 text-xl hover:scale-125 disabled:opacity-50">{emoji}</button>)}
      <button type="button" onClick={reply} aria-label="Reply to message" className="ml-1 grid h-8 w-8 place-items-center rounded-full text-[#0866ff] hover:bg-blue-50"><i className="fa-solid fa-reply" aria-hidden="true"/></button>
      <button type="button" onClick={() => setPickerOpen(false)} aria-label="Close message actions" className="grid h-7 w-7 place-items-center rounded-full text-xs text-slate-400 hover:bg-slate-100"><i className="fa-solid fa-xmark" aria-hidden="true"/></button>
    </div>}
    {grouped.length > 0 && <div className="mt-1 flex w-fit flex-wrap items-center gap-1 rounded-full bg-white px-1.5 py-0.5 shadow-sm">
      {grouped.map(item => <button key={item.emoji} type="button" disabled={pending} onClick={() => react(item.emoji)} className={"rounded-full border px-2 py-0.5 text-[11px] " + (item.mine ? "border-[#0866ff] bg-[#e7f3ff]" : "border-slate-200 bg-white")}>{item.emoji} {item.count}</button>)}
    </div>}
  </div>;
}

export function ReplyPreview({ body, senderName, onCancel }: { body: string; senderName: string; onCancel?: () => void }) {
  return <div className="mb-2 flex items-center gap-2 rounded-xl border-l-4 border-[#0866ff] bg-[#f0f2f5] px-3 py-2">
    <div className="min-w-0 flex-1">
      <p className="text-[11px] font-bold text-[#0866ff]">Replying to {senderName}</p>
      <p className="truncate text-xs text-slate-600">{body}</p>
    </div>
    {onCancel && <button type="button" onClick={onCancel} aria-label="Cancel reply" className="grid h-7 w-7 place-items-center rounded-full text-slate-500 hover:bg-white"><i className="fa-solid fa-xmark" aria-hidden="true"/></button>}
  </div>;
}
