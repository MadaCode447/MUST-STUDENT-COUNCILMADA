import Link from "next/link";
import { getUser } from "@/lib/auth";
import { logoutAction } from "@/actions/auth";
import { isStaff } from "@/lib/permissions";

const NAV: [string, string][] = [
  ["/leadership", "Leadership"], ["/elections", "Elections"], ["/events", "Events"], ["/fundraising", "Fundraising"],
  ["/news", "News"], ["/feedback", "Feedback"], ["/documents", "Documents"], ["/transparency", "Finances"],
];

export async function Header() {
  const user = await getUser();
  return (
    <header className="site-header sticky top-0 z-30">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" className="group flex items-center gap-3">
          <span className="grid h-9 w-9 place-items-center rounded-full bg-[#1d1d1f] text-[11px] font-semibold tracking-wide text-white shadow-soft transition duration-300 group-hover:scale-105">SC</span>
          <span className="text-[15px] font-semibold leading-tight tracking-tight">MUST Student Council</span>
        </Link>
        <nav className="hidden items-center gap-7 text-[13px] font-medium lg:flex" aria-label="Main">
          {NAV.map(([h, l]) => <Link key={h} href={h} className="nav-link">{l}</Link>)}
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
      {/* Mobile nav: pure HTML, no JS required */}
      <details className="menu-disclosure border-t border-black/5 lg:hidden">
        <summary className="px-4 py-3">Menu</summary>
        <nav className="grid grid-cols-2 gap-1 px-3 pb-4 text-sm" aria-label="Mobile">
          {NAV.map(([h, l]) => <Link key={h} href={h} className="rounded-xl px-3 py-2.5 text-[14px] text-neutral-700 transition duration-200 hover:bg-must-50 hover:text-black">{l}</Link>)}
          {!user && <Link href="/login" className="rounded-xl px-3 py-2.5 text-[14px] text-neutral-700 transition duration-200 hover:bg-must-50 hover:text-black sm:hidden">Log in</Link>}
        </nav>
      </details>
    </header>
  );
}
