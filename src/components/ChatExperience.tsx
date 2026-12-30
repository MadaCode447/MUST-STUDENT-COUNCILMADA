"use client";

import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { sendDirectMediaMessageAction, sendDirectMessageAction } from "@/actions/messaging";

type Props = { conversationId: string; children: ReactNode };
const themes = [
  { id: "classic", label: "Classic", background: "#eaf2e9", mine: "#d9fdd3" },
  { id: "midnight", label: "Midnight", background: "#17212b", mine: "#2b5278" },
  { id: "ocean", label: "Ocean", background: "#dceef8", mine: "#c4e5f7" },
  { id: "lavender", label: "Lavender", background: "#eee8f7", mine: "#e1d5f4" },
  { id: "sand", label: "Sand", background: "#f3eadb", mine: "#ead8b9" },
];

export function ChatExperience({ conversationId, children }: Props) {
  const [theme, setTheme] = useState("classic");
  const [file, setFile] = useState<File | null>(null);
  const [caption, setCaption] = useState("");
  const [body, setBody] = useState("");
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [recording, setRecording] = useState(false);
  const [recorded, setRecorded] = useState<File | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const stream = useRef<MediaStream | null>(null);
  const activeTheme = themes.find(t => t.id === theme) ?? themes[0];

  useEffect(() => {
    try { setTheme(localStorage.getItem("must-chat-theme-" + conversationId) || "classic"); } catch {}
  }, [conversationId]);

  function changeTheme(value: string) {
    setTheme(value);
    try { localStorage.setItem("must-chat-theme-" + conversationId, value); } catch {}
  }

  async function startRecording() {
    setError("");
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.current = mediaStream;
      const mime = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"].find(type => MediaRecorder.isTypeSupported(type));
      if (!mime) throw new Error("This browser does not support voice-note recording.");
      const mediaRecorder = new MediaRecorder(mediaStream, { mimeType: mime });
      recorder.current = mediaRecorder;
      chunks.current = [];
      mediaRecorder.ondataavailable = event => { if (event.data.size) chunks.current.push(event.data); };
      mediaRecorder.onstop = () => {
        const audioType = mediaRecorder.mimeType.startsWith("audio/mp4") ? "audio/mp4" : "audio/webm";
        const extension = audioType === "audio/mp4" ? "m4a" : "webm";
        const blob = new Blob(chunks.current, { type: audioType });
        setRecorded(new File([blob], "voice-note." + extension, { type: audioType }));
        stream.current?.getTracks().forEach(track => track.stop());
        stream.current = null;
      };
      mediaRecorder.start();
      setRecording(true);
    } catch {
      setError("Microphone access was not available. Allow microphone permission and try again.");
    }
  }

  function stopRecording() {
    if (recorder.current && recorder.current.state !== "inactive") recorder.current.stop();
    setRecording(false);
  }

  async function uploadAndSend(selected: File, kindOverride?: string) {
    setBusy(true); setError("");
    let form: FormData;
    try {
      const ticket = await fetch("/api/messages/upload", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ conversationId, contentType: selected.type, size: selected.size, fileName: selected.name }) });
      const data = await ticket.json();
      if (!ticket.ok) throw new Error(data.error || "Could not prepare the upload.");
      const put = await fetch(data.uploadUrl, { method: "PUT", headers: { "Content-Type": selected.type }, body: selected });
      if (!put.ok) throw new Error("Storage rejected the upload. Please try again.");
      form = new FormData();
      form.set("conversationId", conversationId);
      form.set("mediaUrl", data.publicUrl);
      form.set("mediaType", kindOverride || data.kind);
      form.set("mediaName", selected.name || data.fileName);
      form.set("mediaSize", String(selected.size));
      form.set("body", caption);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed.");
      setBusy(false);
      return;
    }
    try {
      const result = await sendDirectMediaMessageAction(form);
      if (result?.error) throw new Error(result.error);
      setFile(null); setRecorded(null); setCaption("");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not send the attachment.");
    } finally {
      setBusy(false);
    }
  }

  async function sendText(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!body.trim() || busy) return;
    setBusy(true); setError("");
    const form = new FormData();
    form.set("conversationId", conversationId);
    form.set("body", body);
    try {
      const result = await sendDirectMessageAction(form);
      if (result?.error) throw new Error(result.error);
      setBody("");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not send the message.");
    } finally {
      setBusy(false);
    }
  }

  return <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 py-2.5 sm:px-4">
      <span className="text-xs font-semibold text-slate-600"><i className="fa-solid fa-palette mr-2" aria-hidden="true"/>Chat theme</span>
      <select aria-label="Chat theme" value={theme} onChange={e => changeTheme(e.target.value)} className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700">
        {themes.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
      </select>
    </div>
    <div style={{ backgroundColor: activeTheme.background, ["--chat-outgoing"]: activeTheme.mine } as CSSProperties} className="min-h-[48vh] space-y-3 px-3 py-5 sm:min-h-[58vh] sm:px-6">
      {children}
    </div>
    <div className="border-t border-slate-200 bg-white p-3 sm:p-4">
      <form onSubmit={sendText} className="flex items-end gap-2">
        <input type="hidden" name="conversationId" value={conversationId}/>
        <textarea name="body" value={body} onChange={e => setBody(e.target.value)} maxLength={4000} rows={1} disabled={busy} className="max-h-32 min-h-12 flex-1 resize-y rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100" placeholder="Write a message..."/>
        <button disabled={busy} className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-emerald-600 text-white shadow-sm hover:bg-emerald-700" type="submit" aria-label="Send message"><i className="fa-solid fa-paper-plane" aria-hidden="true"/></button>
      </form>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <label className="cursor-pointer rounded-full border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50">
          <i className="fa-solid fa-paperclip mr-1.5" aria-hidden="true"/>Attach
          <input type="file" className="sr-only" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,application/pdf,text/plain,text/csv,.doc,.docx,.xls,.xlsx,.ppt,.pptx" disabled={busy} onChange={e => { const chosen = e.target.files?.[0]; if (chosen) { setFile(chosen); setRecorded(null); } e.currentTarget.value = ""; }}/>
        </label>
        {!recording
          ? <button type="button" disabled={busy} onClick={startRecording} className="rounded-full border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"><i className="fa-solid fa-microphone mr-1.5" aria-hidden="true"/>Voice note</button>
          : <button type="button" onClick={stopRecording} className="rounded-full bg-red-50 px-3 py-2 text-xs font-semibold text-red-700"><i className="fa-solid fa-stop mr-1.5" aria-hidden="true"/>Stop recording</button>}
        {recording && <span className="text-xs text-red-600">Recording…</span>}
      </div>
      {(file || recorded) && <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
        <p className="truncate text-sm font-medium text-slate-700">{(recorded || file)?.name}</p>
        {recorded && <audio controls src={URL.createObjectURL(recorded)} className="mt-2 w-full"/>}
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
