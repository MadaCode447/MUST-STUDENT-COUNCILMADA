"use client";
import { useEffect, useRef, useState } from "react";
import { scanEventTicketAction } from "@/actions/tickets";

type Detector = { detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue: string }>> };
type DetectorWindow = Window & { BarcodeDetector?: new (options?: { formats: string[] }) => Detector };

export function TicketQrScanner({ eventId }: { eventId: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const frame = useRef<number | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState("");

  const stop = () => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
    setRunning(false);
  };
  useEffect(() => () => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    stream.current?.getTracks().forEach((track) => track.stop());
  }, []);

  async function start() {
    const Constructor = (window as DetectorWindow).BarcodeDetector;
    if (!Constructor) { setMessage("QR camera scanning is not supported by this browser. Enter the ticket code below."); return; }
    try {
      const media = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
      stream.current = media;
      if (video.current) { video.current.srcObject = media; await video.current.play(); }
      const detector = new Constructor({ formats: ["qr_code"] });
      setRunning(true);
      const scan = async () => {
        if (!video.current || !stream.current) return;
        try {
          const found = await detector.detect(video.current);
          if (found[0]?.rawValue) {
            if (input.current) input.current.value = found[0].rawValue;
            stop();
            form.current?.requestSubmit();
            return;
          }
        } catch { /* Continue scanning; manual entry remains available. */ }
        frame.current = requestAnimationFrame(scan);
      };
      frame.current = requestAnimationFrame(scan);
    } catch {
      setMessage("Camera access was denied or unavailable. Enter the ticket code manually.");
    }
  }

  return <div className="mt-3 space-y-3">
    <div className="flex flex-wrap gap-2">
      <button type="button" className="btn" onClick={running ? stop : start}>{running ? "Stop camera" : "Scan QR with camera"}</button>
      {running && <span className="self-center text-xs text-slate-500">Point the rear camera at the ticket QR code.</span>}
    </div>
    <video ref={video} muted playsInline className={running ? "aspect-video w-full max-w-md rounded-lg bg-black object-cover" : "hidden"} />
    {message && <p className="text-xs text-amber-700">{message}</p>}
    <form ref={form} action={scanEventTicketAction} className="flex flex-wrap gap-2">
      <input type="hidden" name="eventId" value={eventId}/>
      <input ref={input} className="input min-w-0 flex-1" name="ticketCode" placeholder="Scan or enter ticket code" required/>
      <button className="btn">Validate ticket</button>
    </form>
  </div>;
}
