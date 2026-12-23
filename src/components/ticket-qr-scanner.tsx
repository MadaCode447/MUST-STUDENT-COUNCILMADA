"use client";

import { useState } from "react";
import { scanEventTicketAction } from "@/actions/tickets";

export function TicketQrScanner({ eventId }: { eventId: string }) {
  const [code, setCode] = useState("");

  return (
    <div className="mt-3 rounded-lg border border-slate-200 p-3">
      <p className="text-sm text-slate-600">
        Scan a ticket QR code with your device, or enter the ticket code below to validate it.
      </p>
      <form action={scanEventTicketAction} className="mt-3 flex flex-col gap-2 sm:flex-row">
        <input type="hidden" name="eventId" value={eventId} />
        <input
          className="input flex-1 font-mono"
          name="ticketCode"
          value={code}
          onChange={(event) => setCode(event.target.value.toUpperCase())}
          placeholder="Enter ticket code"
          autoComplete="off"
          required
        />
        <button className="btn" type="submit">Validate ticket</button>
      </form>
    </div>
  );
}
