"use client";
import { useEffect, useRef, useState } from "react";
import { scanEventTicketAction } from "@/actions/tickets";

type Detector = { detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue: string }>> };
type DetectorWindow = Window & { BarcodeDetector?: new (options?: { formats: string[] }) => Detector };

function cameraErrorMessage(error: unknown) {
  const name = error instanceof DOMException ? error.name : "";
  if (name === "NotAllowedError" || name === "PermissionDeniedError" || name === "SecurityError") return "The browser blocked camera access. Allow Camera for this site in browser settings, then reload.";
  if (name === "NotFoundError" || name === "DevicesNotFoundError") return "No camera was found on this device.";
  if (name === "NotReadableError" || name === "TrackStartError") return "The camera is busy or unavailable. Close other apps using the camera and try again.";
  if (name === "OverconstrainedError") return "The requested camera is unavailable. Try again or use manual ticket-code entry.";
  if (name === "AbortError") return "Camera startup was interrupted. Please try again.";
  return "The browser could not start the camera. Check site permissions and try again.";
}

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
    if (video.current) video.current.srcObject = null;
    setRunning(false);
  };

  useEffect(() => () => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    stream.current?.getTracks().forEach((track) => track.stop());
    if (video.current) video.current.srcObject = null;
  }, []);

  async function start() {
    setMessage("");
    if (!window.isSecureContext) {
      setMessage("Camera access requires a secure HTTPS connection. Open the official HTTPS website.");
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setMessage("This browser does not provide camera access. Open the site in the latest Chrome browser, or enter the ticket code manually.");
      return;
    }
    try {
      // Start the camera before checking QR decoder support.
      const media = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
      stream.current = media;
      if (!video.current) {
        media.getTracks().forEach((track) => track.stop());
        stream.current = null;
        setMessage("The camera preview could not be opened. Please reload and try again.");
        return;
      }
      video.current.srcObject = media;
      await video.current.play();
      setRunning(true);

      const Constructor = (window as DetectorWindow).BarcodeDetector;
      if (!Constructor) {
        setMessage("Camera is on, but this browser cannot read QR codes automatically. Use the ticket-code field below, or open this page in the latest Chrome.");
        return;
      }
      const detector = new Constructor({ formats: ["qr_code"] });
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
        } catch {
          // Continue scanning; manual ticket-code entry remains available.
        }
        if (stream.current) frame.current = requestAnimationFrame(scan);
      };
      frame.current = requestAnimationFrame(scan);
    } catch (error) {
      stop();
      setMessage(cameraErrorMessage(error));
    }
  }

  return <div className="mt-3 space-y-3">
    <div className="flex flex-wrap gap-2">
      <button type="button" className="btn" onClick={running ? stop : start}>{running ? "Stop camera" : "Scan QR with camera"}</button>
      {running && <span className="self-center text-xs text-slate-500">Point the rear camera at the ticket QR code.</span>}
    </div>
    <video ref={video} muted playsInline className={running ? "aspect-video w-full max-w-md rounded-lg bg-black object-cover" : "hidden"} />
    {message && <p role="status" className="text-xs text-amber-700">{message}</p>}
    <form ref={form} action={scanEventTicketAction} className="flex flex-wrap gap-2">
      <input type="hidden" name="eventId" value={eventId}/>
      <input ref={input} className="input min-w-0 flex-1" name="ticketCode" placeholder="Scan or enter ticket code" required/>
      <button className="btn">Validate ticket</button>
    </form>
  </div>;
}
