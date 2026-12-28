"use client";

import { useState, type FormEvent, type ReactNode } from "react";

type Props = {
  action: (formData: FormData) => Promise<void>;
  fileInputName: "video" | "file";
  children: ReactNode;
  submitLabel: string;
  className?: string;
};

export function DirectVideoUploadForm({ action, fileInputName, children, submitLabel, className }: Props) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setError("");
    const form = event.currentTarget;
    const input = form.elements.namedItem(fileInputName);
    const file = input instanceof HTMLInputElement ? input.files?.[0] : undefined;

    // Images and text-only submissions continue through the existing server action.
    const mediaKind = form.elements.namedItem("kind");
    const galleryPhotoMode = fileInputName === "file" && mediaKind instanceof HTMLSelectElement && mediaKind.value !== "VIDEO";
    if (!file || file.size === 0 || file.type.startsWith("image/") || galleryPhotoMode) {
      await action(new FormData(form));
      return;
    }
    if (file.size > 45 * 1024 * 1024) {
      setError("Video is too large. The maximum size is 45 MB.");
      return;
    }
    if (!["video/mp4", "video/webm"].includes(file.type)) {
      setError("Choose an MP4 or WebM video.");
      return;
    }

    setPending(true);
    try {
      const ticket = await fetch("/api/uploads/video", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contentType: file.type, size: file.size }),
      });
      const data = await ticket.json();
      if (!ticket.ok) throw new Error(data.error || "Could not prepare the upload.");

      const uploaded = await fetch(data.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": file.type },
        body: file,
      });
      if (!uploaded.ok) throw new Error("Storage rejected the upload. Check the bucket CORS settings and try again.");

      const formData = new FormData(form);
      formData.delete(fileInputName);
      formData.set("uploadedVideoUrl", data.publicUrl);
      await action(formData);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Video upload failed.");
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className={className}>
      {children}
      {error && <p role="alert" className="md:col-span-2 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {pending && <p role="status" className="md:col-span-2 text-sm font-medium text-blue-700">Uploading video… Please keep this page open.</p>}
      <button className="btn" disabled={pending}>{pending ? "Uploading…" : submitLabel}</button>
    </form>
  );
}
