import Link from "next/link";
import { getUser } from "@/lib/auth";
import { logoutAction } from "@/actions/auth";
import { isStaff } from "@/lib/permissions";

const EMAIL = process.env.NEXT_PUBLIC_COUNCIL_EMAIL ?? "studentcouncil@example.com";
const PHONE = process.env.NEXT_PUBLIC_COUNCIL_PHONE ?? "+265 000 000 000";

type Item = [href: string, label: string];
type Group = { label: string; items: Item[] };

// Grouped like the university site: category dropdowns on desktop, stacked sections on mobile.
// TODO(admin): add an About page once the Council writes its mission statement.
const GROUPS: Group[] = [
  { label: "About", items: [["/leadership", "Leadership"], ["/transparency", "Finances"]] },
  { label: "Elections", items: [["/elections", "Elections"], ["/register", "Register to vote"]] },
  { label: "Students", items: [["/feedback", "Feedback & complaints"], ["/fundraising", "Fundraising"], ["/societies", "Societies"], ["/lost-and-found", "Lost & Found"]]},
  { label: "Media", items: [["/news", "News"], ["/events", "Events"], ["/documents", "Documents"]] },
];

export async function Header() {
  const user = await getUser();
  return (
    <header className="site-header sticky top-0 z-30">
      {/* Top bar: contact details and quick links (desktop and tablet) */}
      <div className="hidden border-b border-black/5 bg-must-50 text-[12px] text-neutral-500 md:block">
        <div className="mx-auto flex h-9 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-5">
            <a href={`mailto:${EMAIL}`} className="transition hover:text-black">{EMAIL}</a>
            <a href={`tel:${PHONE.replace(/\s/g, "")}`} className="transition hover:text-black">{PHONE}</a>
          </div>
          <div className="flex items-center gap-5">
            <Link href="/elections" className="transition hover:text-black">Vote</Link>
            <Link href="/feedback" className="transition hover:text-black">Complaints</Link>
            <Link href="/documents" className="transition hover:text-black">Documents</Link>
          </div>
        </div>
      </div>

      {/* Main bar */}
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" className="group flex items-center gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-xl bg-[#006b2e] p-1 shadow-soft transition duration-300 group-hover:scale-105 sm:h-12 sm:w-12">
            <img
              src="https://www.must.ac.mw/imgs/logo/logo-white.png"
              alt="Malawi University of Science and Technology crest"
              className="h-full w-full object-contain"
            />
          </span>
          <span className="text-[15px] font-semibold leading-tight tracking-tight">MUST Student Council</span>
        </Link>

        {/* Desktop dropdowns: open on hover or keyboard focus, no JavaScript needed */}
        <nav className="hidden items-center gap-1 lg:flex" aria-label="Main">
          {GROUPS.map((g) => (
            <div key={g.label} className="dropdown">
              <button type="button" className="dropdown-trigger">{g.label}</button>
              <div className="dropdown-menu">
                {g.items.map(([h, l]) => <Link key={h} href={h} className="dropdown-link">{l}</Link>)}
              </div>
            </div>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          {user ? (
            <>
              <Link className="btn btn-sm" href={isStaff(user.role) ? "/admin" : "/dashboard"}>{isStaff(user.role) ? "Admin" : "Dashboard"}</Link>
              <form action={logoutAction}><button className="btn btn-ghost btn-sm">Log out</button></form>
            </>
          ) : (
            <>
              <Link className="nav-link hidden px-2 text-[13px] font-medium sm:inline-block" href="/login">Log in</Link>
              <Link className="btn btn-sm" href="/register">Register</Link>
            </>
          )}
        </div>
      </div>

      {/* Mobile menu: pure HTML, no JavaScript required */}
      <details className="menu-disclosure border-t border-black/5 lg:hidden">
        <summary className="px-4 py-3">Menu</summary>
        <nav className="grid gap-5 px-4 pb-6 pt-2" aria-label="Mobile">
          {GROUPS.map((g) => (
            <div key={g.label}>
              <p className="px-1 text-xs font-semibold uppercase tracking-wide text-neutral-400">{g.label}</p>
              <div className="mt-1 grid grid-cols-2 gap-1">
                {g.items.map(([h, l]) => <Link key={h} href={h} onClick={(event) => { event.currentTarget.closest("details")?.removeAttribute("open"); }} className="rounded-xl px-3 py-2.5 text-[14px] text-neutral-700 transition duration-200 hover:bg-must-50 hover:text-black">{l}</Link>)}
              </div>
            </div>
          ))}
          {!user && <Link href="/login" className="rounded-xl px-3 py-2.5 text-[14px] text-neutral-700 transition duration-200 hover:bg-must-50 hover:text-black sm:hidden">Log in</Link>}
        </nav>
      </details>
    </header>
  );
}
