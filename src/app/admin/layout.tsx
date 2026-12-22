import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { can, ROLE_LABELS, type Permission } from "@/lib/permissions";
import { AdminNotificationCentre, AdminSidebarLinks } from "@/components/admin-notifications";

const LINKS: [string, string, Permission][] = [
  ["/admin/hostels", "Hostel Assessment", "hostel.view"],
  ["/admin/users", "Students & roles", "users.manage"],
  ["/admin/registry", "Student registry", "registry.manage"],
  ["/admin/positions", "Positions & leaders", "positions.manage"],
  ["/admin/events", "Events", "events.manage"],
  ["/admin/announcements", "Announcements", "announcements.manage"],
  ["/admin/societies", "Societies", "societies.manage"],
  ["/admin/lost-and-found", "Lost & Found", "lostfound.manage"],
  ["/admin/welfare", "Accommodation & welfare", "welfare.manage"],
  ["/admin/academic-affairs", "Academic Affairs", "academic.review"],
  ["/admin/campaigns", "Fundraising", "campaigns.manage"],
  ["/admin/elections", "Elections", "elections.manage"],
  ["/admin/documents", "Documents", "documents.manage"],
  ["/admin/finance", "Financial reports", "finance.manage"],
  ["/admin/feedback", "Complaints", "feedback.review"],
  ["/admin/analytics", "Analytics", "analytics.view"],
  ["/admin/audit", "Audit log", "audit.view"],
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireStaff();
  const permitted = LINKS.filter(([, , permission]) => can(user.role, permission, user.permissions)).map(([href, label]) => [href, label] as [string, string]);
  return <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 lg:grid-cols-[220px_1fr]">
    <aside className="card h-fit !p-3 text-sm">
      <p className="px-2 pb-2 text-xs uppercase tracking-wide text-slate-400">{ROLE_LABELS[user.role]}</p>
      <nav className="flex flex-wrap gap-1 lg:flex-col" aria-label="Admin">
        <Link href="/admin" className="rounded px-2 py-1.5 font-medium hover:bg-must-50">Overview</Link>
        <AdminNotificationCentre />
        <AdminSidebarLinks links={permitted} />
      </nav>
    </aside>
    <div className="min-w-0">{children}</div>
  </div>;
}
