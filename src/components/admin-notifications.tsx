"use client";

import Link from "next/link";
import { Icon, type IconName } from "@/components/Icon";
import { Icon } from "@/components/Icon";
import { useCallback, useEffect, useMemo, useState } from "react";

type Counts = Record<string, number>;
const sections = [
  ["societies", "Societies", "/admin/societies"],
  ["lostFound", "Lost & Found", "/admin/lost-and-found"],
  ["elections", "Elections", "/admin/elections"],
  ["fundraising", "Fundraising", "/admin/campaigns"],
  ["welfare", "Accommodation & welfare", "/admin/welfare"],
  ["academic", "Academic Affairs", "/admin/academic-affairs"],
  ["events", "Events", "/admin/events"],
  ["complaints", "Complaints", "/admin/feedback"],
] as const;

function Badge({ count }: { count: number }) {
  if (!count) return null;
  return <span className="ml-auto inline-flex min-w-5 items-center justify-center rounded-full bg-red-600 px-1.5 py-0.5 text-[11px] font-bold leading-none text-white">{count > 99 ? "99+" : count}</span>;
}

function useAdminCounts() {
  const [counts, setCounts] = useState<Counts>({});
  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/notifications", { cache: "no-store" });
      if (response.ok) {
        const data = await response.json();
        if (data.counts && typeof data.counts === "object") setCounts(data.counts as Counts);
      }
    } catch { /* retain last successful server response */ }
  }, []);
  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), 20000);
    return () => window.clearInterval(timer);
  }, [refresh]);
  return counts;
}

export function AdminNotificationCentre() {
  const counts = useAdminCounts();
  const [open, setOpen] = useState(false);
  const total = useMemo(() => Object.values(counts).reduce((sum, n) => sum + n, 0), [counts]);
  return (
    <div className="relative">
      <button type="button" onClick={() => setOpen((value) => !value)}
        className="flex w-full items-center gap-2 rounded px-2 py-2 text-left font-medium hover:bg-must-50"
        aria-expanded={open} aria-label={`Admin notifications, ${total} items requiring attention`}>
        <Icon name="bell" className="w-4" /><span>Notifications</span><Badge count={total} />
      </button>
      {open && <div className="absolute left-0 top-full z-50 mt-2 w-[min(22rem,calc(100vw-2rem))] rounded-xl border border-slate-200 bg-white p-3 text-slate-900 shadow-xl lg:left-auto lg:right-0">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2"><strong className="text-sm">Needs your attention</strong><span className="text-xs text-slate-500">{total} pending</span></div>
        <div className="max-h-80 overflow-y-auto py-1">
          {sections.filter(([key]) => key in counts).map(([key, label, href]) => <Link key={key} href={href} onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-lg px-2 py-2 text-sm hover:bg-slate-50"><span>{label}</span><Badge count={counts[key] ?? 0} /></Link>)}
          {total === 0 && <p className="px-2 py-4 text-sm text-slate-500">You're all caught up. No pending items.</p>}
        </div>
        <p className="border-t border-slate-100 pt-2 text-[11px] text-slate-500">Automatically updates every 20 seconds. Items remain pending until handled.</p>
      </div>}
    </div>
  );
}

export function AdminSidebarLinks({ links }: { links: [string, string][] }) {
  const counts = useAdminCounts();
  const iconByHref: Record<string, IconName> = { "/admin/hostels":"building", "/admin/users":"users", "/admin/registry":"clipboard", "/admin/positions":"user", "/admin/events":"calendar", "/admin/announcements":"newspaper", "/admin/societies":"users", "/admin/lost-and-found":"folder", "/admin/welfare":"bed", "/admin/academic-affairs":"graduation-cap", "/admin/campaigns":"wallet", "/admin/elections":"vote", "/admin/documents":"file", "/admin/finance":"chart", "/admin/feedback":"message", "/admin/analytics":"chart", "/admin/audit":"shield" };\n  const keyByHref: Record<string, string> = {
    "/admin/societies": "societies", "/admin/lost-and-found": "lostFound",
    "/admin/elections": "elections", "/admin/campaigns": "fundraising",
    "/admin/welfare": "welfare", "/admin/academic-affairs": "academic", "/admin/events": "events", "/admin/feedback": "complaints",
  };
  return <>{links.map(([href, label]) => <Link key={href} href={href} className="flex items-center gap-2 rounded px-2 py-1.5 hover:bg-must-50"><Icon name={iconByHref[href] ?? "folder"} className="w-4 text-must-600" /><span>{label}</span><Badge count={counts[keyByHref[href]] ?? 0} /></Link>)}</>;
}
