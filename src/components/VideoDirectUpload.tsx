"use client";
import { useEffect, useRef, useState, type ChangeEvent } from "react";

type State = { phase: "idle" | "uploading" | "done" | "error"; pct: number; msg: string };

/**
 * A video picker that uploads the file straight to storage, then writes the finished link into the
 * form field called `target` (for example "videoLink"). The form is then saved as usual with that link,
 * so the large file never goes through the website's server.
 */
export function VideoDirectUpload({ id, target }: { id: string; target: string }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const busy = useRef(false);
  const [state, setState] = useState<State>({ phase: "idle", pct: 0, msg: "" });

  // Do not let the form be sent while a video is still on its way
  useEffect(() => {
    const form = inputRef.current?.form;
    if (!form) return;
    const block = (e: Event) => {
      if (!busy.current) return;
      e.preventDefault();
      e.stopPropagation();
      setState((s) => ({ ...s, msg: "Please wait until the video has finished uploading." }));
    };
    form.addEventListener("submit", block);
    return () => form.removeEventListener("submit", block);
  }, []);

  async function onPick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    const field = inputRef.current?.form?.elements.namedItem(target) as HTMLInputElement | null;
    if (!file) return;
    if (!field) { setState({ phase: "error", pct: 0, msg: "Upload field not found on this form." }); return; }

    busy.current = true;
    setState({ phase: "uploading", pct: 0, msg: "" });
    try {
      const res = await fetch("/api/uploads/sign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contentType: file.type, size: file.size }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Could not start the upload.");

      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("PUT", data.uploadUrl);
        xhr.setRequestHeader("Content-Type", data.contentType);
        xhr.upload.onprogress = (ev) => {
          if (ev.lengthComputable) setState({ phase: "uploading", pct: Math.round((ev.loaded / ev.total) * 100), msg: "" });
        };
        xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`Storage refused the upload (code ${xhr.status}).`)));
        xhr.onerror = () => reject(new Error("The upload was blocked or the connection was lost. Check your connection and try again."));
        xhr.send(file);
      });

      field.value = data.publicUrl;
      setState({ phase: "done", pct: 100, msg: "Video uploaded. Press the save button below to finish." });
    } catch (err) {
      if (inputRef.current) inputRef.current.value = "";
      setState({ phase: "error", pct: 0, msg: (err as Error).message });
    } finally {
      busy.current = false;
    }
  }

  return (
    <div>
      <input ref={inputRef} id={id} type="file" accept="video/mp4,video/webm" className="input" onChange={onPick} disabled={state.phase === "uploading"} />
      {state.phase === "uploading" && (
        <div role="status" className="mt-2 text-sm text-slate-600">
          <div className="h-2 overflow-hidden rounded-full bg-must-100"><div className="h-full rounded-full bg-must-600 transition-all" style={{ width: `${state.pct}%` }} /></div>
          <p className="mt-1">Uploading video… {state.pct}%. Keep this page open.</p>
        </div>
      )}
      {state.phase === "done" && <p role="status" className="mt-2 text-sm text-emerald-700">{state.msg}</p>}
      {state.phase === "error" && <p role="alert" className="mt-2 text-sm text-red-700">{state.msg}</p>}
      {state.phase === "idle" && state.msg && <p role="alert" className="mt-2 text-sm text-red-700">{state.msg}</p>}
    </div>
  );
}
