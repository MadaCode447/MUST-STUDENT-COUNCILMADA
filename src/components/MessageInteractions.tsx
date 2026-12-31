"use client";

import { useRef, useState, useTransition, type ReactNode } from "react";
import { clearConversationForMeAction, deleteDirectMessageAction, toggleMessageReactionAction } from "@/actions/messaging";

type Reaction = { emoji: string; userId: string };
const quickReactions = ["👍", "❤️", "😂", "😮", "😢", "🙏"];

export function MessageBody({ body }: { body: string }) {
  return <span className="whitespace-pre-wrap break-words text-[15px] leading-[1.35] text-slate-900">
    {body.split(/(@[\p{L}\p{N}_.-]+)/gu).map((part, index) =>
      part.startsWith("@")
        ? <span key={index} className="font-semibold text-[#c026d3]">{part}</span>
        : <span key={index}>{part}</span>
    )}
  </span>;
}

export function MessageControls({ isMine, messageId, body, senderName, reactions, currentUserId, children, className = "", bubbleClassName = "" }: {
  isMine: boolean;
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
  const [menuOpen, setMenuOpen] = useState(false);
  const [reactionOpen, setReactionOpen] = useState(false);

  function reply() {
    window.dispatchEvent(new CustomEvent("must:reply-to-message", {
      detail: { id: messageId, body: body || "Attachment", senderName },
    }));
    setMenuOpen(false);
  }
  function remove(mode: "me" | "everyone") {
    const label = mode === "everyone" ? "Delete this message for everyone?" : "Delete this message from your chat?";
    if (!window.confirm(label)) return;
    const fd = new FormData();
    fd.set("messageId", messageId);
    fd.set("mode", mode);
    setMenuOpen(false);
    startTransition(async () => { await deleteDirectMessageAction(fd); });
  }
  function react(emoji: string) {
    const fd = new FormData();
    fd.set("messageId", messageId);
    fd.set("emoji", emoji);
    setMenuOpen(false);
    setReactionOpen(false);
    startTransition(async () => { await toggleMessageReactionAction(fd); });
  }
  const grouped = quickReactions.map(emoji => ({
    emoji,
    count: reactions.filter(item => item.emoji === emoji).length,
    mine: reactions.some(item => item.emoji === emoji && item.userId === currentUserId),
  })).filter(item => item.count > 0);

  return <div className={"relative min-w-0 group/message " + className}>
    <div className={bubbleClassName}>{children}</div>
    <button
      type="button"
      onClick={() => { setMenuOpen(open => !open); setReactionOpen(false); }}
      disabled={pending}
      aria-label="Message options"
      aria-expanded={menuOpen}
      className="absolute -top-2 right-0 z-10 grid h-7 w-7 place-items-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-sm transition hover:bg-slate-50 disabled:opacity-50 sm:opacity-0 sm:group-hover/message:opacity-100 sm:focus:opacity-100"
    >
      <i className="fa-solid fa-ellipsis" aria-hidden="true"/>
    </button>
    {menuOpen && <div className="absolute right-0 top-full z-40 mt-1 w-[min(82vw,240px)] overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5 text-left shadow-xl">
      {reactionOpen ? <>
        <div className="flex items-center justify-between px-2 py-1">
          <span className="text-xs font-semibold text-slate-600">React to message</span>
          <button type="button" onClick={() => setReactionOpen(false)} className="text-xs text-slate-500">Back</button>
        </div>
        <div className="grid grid-cols-6 gap-1 p-1">
          {quickReactions.map(emoji => <button key={emoji} type="button" disabled={pending} onClick={() => react(emoji)} aria-label={"React " + emoji} className="grid h-9 w-9 place-items-center rounded-lg text-xl hover:bg-fuchsia-50 disabled:opacity-50">{emoji}</button>)}
        </div>
      </> : <>
        <button type="button" onClick={() => setReactionOpen(true)} className="flex min-h-10 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium text-slate-700 hover:bg-slate-50">
          <i className="fa-regular fa-face-smile w-4 text-center text-fuchsia-600" aria-hidden="true"/>React
        </button>
        <button type="button" onClick={reply} className="flex min-h-10 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium text-slate-700 hover:bg-slate-50">
          <i className="fa-solid fa-reply w-4 text-center text-fuchsia-600" aria-hidden="true"/>Reply
        </button>
        <div className="my-1 border-t border-slate-100"/>
        <button type="button" onClick={() => remove("me")} className="flex min-h-10 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium text-slate-700 hover:bg-slate-50">
          <i className="fa-regular fa-trash-can w-4 text-center" aria-hidden="true"/>Delete for me
        </button>
        {isMine && <button type="button" onClick={() => remove("everyone")} className="flex min-h-10 w-full items-center gap-3 rounded-lg px-3 text-sm font-semibold text-red-600 hover:bg-red-50">
          <i className="fa-solid fa-trash-can w-4 text-center" aria-hidden="true"/>Delete for everyone
        </button>}
      </>}
    </div>}
    {grouped.length > 0 && <div className="mt-1 flex w-fit flex-wrap items-center gap-1 rounded-full bg-white px-1.5 py-0.5 shadow-sm">
      {grouped.map(item => <button key={item.emoji} type="button" disabled={pending} onClick={() => react(item.emoji)} className={"rounded-full border px-2 py-0.5 text-[11px] " + (item.mine ? "border-[#c026d3] bg-[#fdf2f8]" : "border-slate-200 bg-white")}>{item.emoji} {item.count}</button>)}
    </div>}
  </div>;
}

export function ReplyPreview({ body, senderName, onCancel }: { body: string; senderName: string; onCancel?: () => void }) {
  return <div className="mb-2 flex items-center gap-2 rounded-xl border-l-4 border-[#c026d3] bg-[#f0f2f5] px-3 py-2">
    <div className="min-w-0 flex-1">
      <p className="text-[11px] font-bold text-[#c026d3]">Replying to {senderName}</p>
      <p className="truncate text-xs text-slate-600">{body}</p>
    </div>
    {onCancel && <button type="button" onClick={onCancel} aria-label="Cancel reply" className="grid h-7 w-7 place-items-center rounded-full text-slate-500 hover:bg-white"><i className="fa-solid fa-xmark" aria-hidden="true"/></button>}
  </div>;
}


export function ClearConversationButton({ conversationId }: { conversationId: string }) {
  const [pending, startTransition] = useTransition();
  function clear() {
    if (!window.confirm("Clear this chat from your account? The other person will keep their messages.")) return;
    const fd = new FormData();
    fd.set("conversationId", conversationId);
    startTransition(async () => { await clearConversationForMeAction(fd); });
  }
  return <button type="button" onClick={clear} disabled={pending}
    className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-slate-500 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
    aria-label="Clear chat" title="Clear chat">
    <i className="fa-solid fa-broom" aria-hidden="true" />
  </button>;
}
