"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { sendDirectMediaMessageAction, sendDirectMessageAction } from "@/actions/messaging";
import { ReplyPreview } from "@/components/MessageInteractions";
import { ChatRealtimeSync } from "@/components/ChatRealtimeSync";

type MentionableUser = { id: string; name: string };
type ReplyTarget = { id: string; body: string; senderName: string };
type Props = { conversationId: string; children: ReactNode; mentionableUsers?: MentionableUser[] };
type Presence = { typing: boolean; recording: boolean };
type PendingMessage = { id: string; body: string; createdAt: number; status: "sending" | "sent" | "failed" };
export function ChatExperience({ conversationId, children, mentionableUsers = [] }: Props) {
  const [file, setFile] = useState<File | null>(null);
  const [caption, setCaption] = useState("");
  const [body, setBody] = useState("");
  const [replyTarget, setReplyTarget] = useState<ReplyTarget | null>(null);
  const [mentionSearch, setMentionSearch] = useState<string | null>(null);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [recording, setRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [previewUrl, setPreviewUrl] = useState("");
  const cancelRecording = useRef(false);
  const [recorded, setRecorded] = useState<File | null>(null);
  const composerInputRef = useRef<HTMLTextAreaElement | null>(null);
  const messagesScrollRef = useRef<HTMLDivElement | null>(null);
  const hasInitialScroll = useRef(false);
  const wasAtBottom = useRef(true);
  const [presence, setPresence] = useState<Presence>({ typing: false, recording: false });
  const handleLivePresence = useCallback((next: Presence) => setPresence(next), []);
  const [pendingMessages, setPendingMessages] = useState<PendingMessage[]>([]);
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const stream = useRef<MediaStream | null>(null);
  useEffect(() => {
    if (!recorded) { setPreviewUrl(""); return; }
    const url = URL.createObjectURL(recorded);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [recorded]);

  useEffect(() => {
    if (!recording) return;
    const started = Date.now();
    const timer = window.setInterval(() => setRecordingSeconds(Math.floor((Date.now() - started) / 1000)), 250);
    return () => window.clearInterval(timer);
  }, [recording]);

  // Keep the chat panel inside the actually visible screen area when the
  // Android/iOS virtual keyboard opens. Some mobile browsers overlay the
  // keyboard without resizing fixed 100dvh elements, hiding the composer.
  useEffect(() => {
    const panel = composerInputRef.current?.closest<HTMLElement>("[data-chat-viewport]");
    const viewport = window.visualViewport;
    if (!panel || !viewport) return;

    const syncVisibleViewport = () => {
      panel.style.height = Math.max(0, Math.round(viewport.height)) + "px";
      panel.style.top = Math.max(0, Math.round(viewport.offsetTop)) + "px";
      panel.style.bottom = "auto";
    };

    syncVisibleViewport();
    viewport.addEventListener("resize", syncVisibleViewport);
    viewport.addEventListener("scroll", syncVisibleViewport);
    window.addEventListener("resize", syncVisibleViewport);
    return () => {
      viewport.removeEventListener("resize", syncVisibleViewport);
      viewport.removeEventListener("scroll", syncVisibleViewport);
      window.removeEventListener("resize", syncVisibleViewport);
      panel.style.height = "";
      panel.style.top = "";
      panel.style.bottom = "";
    };
  }, [conversationId]);

  const updatePresence = useCallback(async (status: "typing" | "recording" | "idle") => {
    try {
      await fetch("/api/messages/presence", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId, status }),
        keepalive: status === "idle",
      });
    } catch {}
  }, [conversationId]);

  // Start at the newest message once. During refreshes, preserve the reader's
  // position unless they were already at the bottom of the conversation.
  useEffect(() => {
    const pane = messagesScrollRef.current;
    if (!pane) return;
    if (!hasInitialScroll.current || wasAtBottom.current) {
      pane.scrollTop = pane.scrollHeight;
      wasAtBottom.current = true;
    }
    hasInitialScroll.current = true;
  }, [conversationId, children]);

  function handleMessagesScroll() {
    const pane = messagesScrollRef.current;
    if (!pane) return;
    wasAtBottom.current = pane.scrollHeight - pane.scrollTop - pane.clientHeight < 96;
  }

  useEffect(() => {
    const onReply = (event: Event) => setReplyTarget((event as CustomEvent<ReplyTarget>).detail);
    window.addEventListener("must:reply-to-message", onReply);

    const recordingHeartbeatId = window.setInterval(() => {
      if (recorder.current?.state === "recording") void updatePresence("recording");
    }, 5000);
    return () => {
      window.removeEventListener("must:reply-to-message", onReply);
      window.clearInterval(recordingHeartbeatId);
      void updatePresence("idle");
      stream.current?.getTracks().forEach(track => track.stop());
    };
  }, [conversationId, updatePresence]);

  async function startRecording() {
    setError("");
    setRecorded(null);
    setRecordingSeconds(0);
    cancelRecording.current = false;
    if (!window.isSecureContext) {
      setError("Microphone access requires a secure HTTPS connection. Open the website using its HTTPS address.");
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("This browser does not support voice recording. Please update Chrome or use a supported browser.");
      return;
    }
    try {
      // Call getUserMedia directly from the microphone button interaction
      // so Android Chrome can display its native permission prompt.
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      stream.current = mediaStream;
      const mime = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"]
        .find(type => MediaRecorder.isTypeSupported(type));
      const mediaRecorder = mime ? new MediaRecorder(mediaStream, { mimeType: mime }) : new MediaRecorder(mediaStream);
      recorder.current = mediaRecorder;
      chunks.current = [];
      mediaRecorder.ondataavailable = event => { if (event.data.size > 0) chunks.current.push(event.data); };
      mediaRecorder.onerror = () => {
        setError("The browser could not record audio. Please check microphone access and try again.");
        setRecording(false);
        mediaStream.getTracks().forEach(track => track.stop());
        stream.current = null;
        void updatePresence("idle");
      };
      mediaRecorder.onstop = () => {
        const actualType = mediaRecorder.mimeType || chunks.current[0]?.type || "audio/webm";
        const audioType = actualType.toLowerCase().includes("mp4") ? "audio/mp4"
          : actualType.toLowerCase().includes("ogg") ? "audio/ogg" : "audio/webm";
        const extension = audioType === "audio/mp4" ? "m4a" : audioType === "audio/ogg" ? "ogg" : "webm";
        const blob = new Blob(chunks.current, { type: audioType });
        if (!cancelRecording.current && blob.size > 0) {
          setRecorded(new File([blob], "voice-note." + extension, { type: audioType }));
        }
        mediaStream.getTracks().forEach(track => track.stop());
        stream.current = null;
        setRecording(false);
        void updatePresence("idle");
      };
      mediaRecorder.start(250);
      setRecording(true);
      void updatePresence("recording");
    } catch (error) {
      const name = error instanceof Error ? error.name : "";
      if (name === "NotAllowedError" || name === "PermissionDeniedError" || name === "SecurityError") {
        setError("Microphone permission was denied. In Android Chrome, open the site controls beside the address, choose Permissions, allow Microphone, then try again.");
      } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
        setError("No microphone was found on this device.");
      } else if (name === "NotReadableError" || name === "TrackStartError") {
        setError("Your microphone is currently being used by another app. Close that app and try again.");
      } else {
        setError(error instanceof Error ? error.message : "Could not start recording. Check your microphone permission and try again.");
      }
      stream.current?.getTracks().forEach(track => track.stop());
      stream.current = null;
    }
  }

  function stopRecording(cancel = false) {
    cancelRecording.current = cancel;
    const current = recorder.current;
    if (current && current.state !== "inactive") current.stop();
    else {
      stream.current?.getTracks().forEach(track => track.stop());
      stream.current = null;
      setRecording(false);
    }
    setRecording(false);
    void updatePresence("idle");
  }

  async function uploadAndSend(selected: File, kindOverride?: string) {
    setBusy(true); setError(""); void updatePresence("idle");
    let form: FormData;
    try {
      const ticket = await fetch("/api/messages/upload", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ conversationId, contentType: selected.type, size: selected.size, fileName: selected.name }) });
      const data = await ticket.json();
      if (!ticket.ok) throw new Error(data.error || "Could not prepare the upload.");
      const put = await fetch(data.uploadUrl, { method: "PUT", headers: { "Content-Type": selected.type }, body: selected });
      if (!put.ok) {
        const detail = (await put.text().catch(() => "")).replace(/\s+/g, " ").slice(0, 280);
        throw new Error("Storage upload failed (" + put.status + "). " + (detail || "Check the Supabase bucket and upload permissions."));
      }
      form = new FormData();
      form.set("conversationId", conversationId);
      form.set("mediaUrl", data.publicUrl);
      form.set("mediaType", kindOverride || data.kind);
      form.set("mediaName", selected.name || data.fileName);
      form.set("mediaSize", String(selected.size));
      form.set("body", caption);
      if (replyTarget) form.set("replyToId", replyTarget.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed.");
      setBusy(false);
      return;
    }
    try {
      const result = await sendDirectMediaMessageAction(form);
      if (result?.error) throw new Error(result.error);
      setFile(null); setRecorded(null); setCaption(""); setReplyTarget(null);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not send the attachment.");
    } finally {
      setBusy(false);
    }
  }

  async function sendText(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const messageText = body.trim();
    if (!messageText || busy) return;
    const localId = "local-" + Date.now() + "-" + Math.random().toString(36).slice(2, 8);
    const reply = replyTarget;
    setPendingMessages(current => [...current, { id: localId, body: messageText, createdAt: Date.now(), status: "sending" }]);
    setBody("");
    setReplyTarget(null);
    setMentionSearch(null);
    setBusy(true);
    setError("");
    void updatePresence("idle");
    const form = new FormData();
    form.set("conversationId", conversationId);
    form.set("body", messageText);
    if (reply) form.set("replyToId", reply.id);
    try {
      const result = await sendDirectMessageAction(form);
      if (result?.error) throw new Error(result.error);
      setPendingMessages(current => current.map(message => message.id === localId ? { ...message, status: "sent" } : message));
      router.refresh();
      window.setTimeout(() => {
        setPendingMessages(current => current.filter(message => message.id !== localId));
      }, 1800);
    } catch (e) {
      setPendingMessages(current => current.map(message => message.id === localId ? { ...message, status: "failed" } : message));
      setError(e instanceof Error ? e.message : "Could not send the message.");
      setBody(current => current || messageText);
    } finally {
      setBusy(false);
    }
  }

  return <div className="flex h-full min-h-0 w-full flex-1 flex-col overflow-hidden bg-white">
    <ChatRealtimeSync conversationId={conversationId} onPresenceChange={handleLivePresence} />
    <div
      ref={messagesScrollRef}
      onScroll={handleMessagesScroll}
      className="min-h-0 flex-1 space-y-3 overflow-x-hidden overflow-y-auto overscroll-y-contain bg-white px-3 py-4 sm:px-6"
    >
      {children}
      {pendingMessages.map(message => <div key={message.id} className="flex items-end justify-end gap-2" aria-live="polite">
        <div className="w-fit max-w-[82%] rounded-2xl rounded-br-md border border-blue-500/20 bg-gradient-to-br from-sky-500 via-blue-600 to-indigo-600 px-3 py-2 text-white shadow-md sm:max-w-[72%]">
          <p className="whitespace-pre-wrap break-words text-[15px] leading-[1.35] text-white">{message.body}</p>
          <span className="ml-2 inline-flex items-center gap-1 whitespace-nowrap align-baseline text-[10px] leading-none text-white/85">
            {new Date(message.createdAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
            {message.status === "sending" ? <><i className="fa-solid fa-clock" aria-hidden="true"/>Sending</> : message.status === "sent" ? <><i className="fa-solid fa-check" aria-hidden="true"/>Sent</> : <><i className="fa-solid fa-circle-exclamation text-red-600" aria-hidden="true"/>Not sent</>}
          </span>
        </div>
      </div>)}
    </div>
    {(presence.typing || presence.recording) && <div className="border-t border-fuchsia-100 bg-white px-4 py-2 text-xs font-semibold text-fuchsia-600" aria-live="polite">
      <i className={"fa-solid " + (presence.recording ? "fa-microphone" : "fa-ellipsis") + " mr-2"} aria-hidden="true"/>
      {presence.recording ? "Recording audio…" : "Typing…"}
    </div>}
    <div className="sticky bottom-0 z-30 mt-auto w-full shrink-0 border-t border-slate-200 bg-white px-2 pb-[max(.85rem,env(safe-area-inset-bottom))] pt-2 shadow-[0_-6px_22px_rgba(15,23,42,.12)] sm:px-4 sm:py-3">
      {replyTarget && <ReplyPreview body={replyTarget.body} senderName={replyTarget.senderName} onCancel={() => setReplyTarget(null)}/> }
      <form onSubmit={sendText} className="flex items-end gap-1.5 sm:gap-2">
        <input type="hidden" name="conversationId" value={conversationId}/>
        <label className="relative grid h-11 w-9 shrink-0 cursor-pointer place-items-center rounded-full text-slate-500 transition hover:bg-fuchsia-50 hover:text-fuchsia-600" title="Attach a file">
          <i className="fa-solid fa-paperclip text-lg" aria-hidden="true"/>
          <input type="file" aria-label="Choose an attachment" className="absolute inset-0 h-full w-full cursor-pointer opacity-0" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,application/pdf,text/plain,text/csv,.doc,.docx,.xls,.xlsx,.ppt,.pptx" disabled={busy} onChange={e => { const chosen = e.target.files?.[0]; if (chosen) { setFile(chosen); setRecorded(null); setError(""); } e.currentTarget.value = ""; }}/>
        </label>
        <button type="button" onClick={() => composerInputRef.current?.focus()} aria-label="Open your phone keyboard for emojis" title="Use your phone keyboard emojis" className="grid h-11 w-9 shrink-0 place-items-center rounded-full text-slate-600 transition hover:bg-sky-50 hover:text-blue-600"><i className="fa-regular fa-face-smile text-xl" aria-hidden="true"/></button>
        <textarea ref={composerInputRef} name="body" value={body} onChange={e => { const next = e.target.value; setBody(next); const match = next.match(/(?:^|\s)@([^\s@]*)$/); setMentionSearch(match ? match[1] : null); void updatePresence(next.trim() ? "typing" : "idle"); }} onBlur={() => { if (!recording) void updatePresence("idle"); }} maxLength={4000} rows={1} disabled={busy} className="max-h-32 min-h-11 min-w-0 flex-1 resize-none rounded-[22px] border border-transparent bg-[#fff7fb] px-4 py-3 text-sm text-[#292235] outline-none placeholder:text-[#8b8494] focus:border-fuchsia-400 focus:bg-white focus:ring-2 focus:ring-fuchsia-100" placeholder="Write a message..."/>
        {!body.trim() && !recording
          ? <button type="button" disabled={busy} onClick={startRecording} className="grid h-11 w-10 shrink-0 place-items-center rounded-full text-slate-600 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50" aria-label="Record voice note" title="Record voice note"><i className="fa-solid fa-microphone text-lg" aria-hidden="true"/></button>
          : recording
            ? <button type="button" onClick={() => stopRecording()} className="grid h-11 w-10 shrink-0 place-items-center rounded-full bg-rose-50 text-rose-700" aria-label="Stop recording" title="Stop recording"><i className="fa-solid fa-stop" aria-hidden="true"/></button>
            : <button disabled={busy} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-gradient-to-tr from-fuchsia-600 via-rose-500 to-amber-400 text-white shadow-sm hover:brightness-105 disabled:opacity-60" type="submit" aria-label="Send message"><i className="fa-solid fa-paper-plane" aria-hidden="true"/></button>}
      </form>
      {recording && <div className="mt-2 flex items-center justify-between rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700" aria-live="polite">
          <span><i className="fa-solid fa-circle mr-2 animate-pulse" aria-hidden="true"/>Recording · {Math.floor(recordingSeconds / 60).toString().padStart(2, "0")}:{(recordingSeconds % 60).toString().padStart(2, "0")}</span>
          <button type="button" onClick={() => stopRecording(true)} className="rounded-full px-3 py-1 text-rose-700 hover:bg-rose-100">Cancel</button>
        </div>}
      {mentionSearch !== null && mentionableUsers.filter(person => person.name.toLowerCase().includes(mentionSearch.toLowerCase())).length > 0 && <div className="mt-2 flex flex-wrap gap-2 rounded-xl border border-fuchsia-100 bg-gradient-to-r from-fuchsia-50 to-rose-50 p-2">{mentionableUsers.filter(person => person.name.toLowerCase().includes(mentionSearch.toLowerCase())).map(person => <button key={person.id} type="button" onClick={() => { setBody(current => current.replace(/(?:^|\s)@[^\s@]*$/, match => match.startsWith(" ") ? " @" + person.name + " " : "@" + person.name + " ")); setMentionSearch(null); }} className="rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-fuchsia-700 shadow-sm">@{person.name}</button>)}</div>}
      {(file || recorded) && <div className="mt-3 rounded-xl border border-rose-100 bg-rose-50/50 p-3">
        <p className="truncate text-sm font-medium text-slate-700">{(recorded || file)?.name}</p>
        {recorded && <audio controls preload="metadata" src={previewUrl} className="mt-2 w-full"/>}
        <input value={caption} onChange={e => setCaption(e.target.value)} maxLength={1000} placeholder="Add a caption (optional)" className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"/>
        <div className="mt-2 flex gap-2">
          <button type="button" disabled={busy} onClick={() => uploadAndSend(recorded || file!)} className="btn btn-sm">{busy ? "Sending…" : "Send attachment"}</button>
          <button type="button" disabled={busy} onClick={() => { setFile(null); setRecorded(null); setCaption(""); }} className="btn btn-ghost btn-sm">Cancel</button>
        </div>
      </div>}
      {error && <p role="alert" className="mt-2 rounded-lg bg-red-50 p-2 text-xs text-red-700">{error}</p>}
      <p className="mt-2 text-[10px] text-slate-400">Images: 10 MB · Voice notes: 15 MB · Documents: 20 MB · Videos: 45 MB</p>
    </div>
  </div>;
}
