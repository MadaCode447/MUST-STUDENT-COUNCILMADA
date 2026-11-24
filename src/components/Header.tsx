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
    <header className="sticky top-0 z-30 border-b border-black/5 bg-white/75 backdrop-blur-xl backdrop-saturate-150">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="grid h-8 w-8 place-items-center rounded-full bg-[#1d1d1f] text-[11px] font-semibold text-white">SC</span>
          <span className="text-[15px] font-semibold leading-none tracking-tight">MUST Student Council</span>
        </Link>
        <nav className="hidden items-center gap-6 text-[13px] text-neutral-600 lg:flex" aria-label="Main">
          {NAV.map(([h, l]) => <Link key={h} href={h} className="hover:text-black">{l}</Link>)}
        </nav>
        <div className="flex items-center gap-2">
          {user ? (
            <>
              <Link className="btn btn-sm" href={isStaff(user.role) ? "/admin" : "/dashboard"}>{isStaff(user.role) ? "Admin" : "Dashboard"}</Link>
              <form action={logoutAction}><button className="btn btn-ghost btn-sm">Log out</button></form>
            </>
          ) : (
            <>
              <Link className="px-2 text-[13px] text-neutral-600 hover:text-black" href="/login">Log in</Link>
              <Link className="btn btn-sm" href="/register">Register</Link>
            </>
          )}
        </div>
      </div>
      {/* Mobile nav: pure HTML, no JS required */}
      <details className="border-t border-black/5 lg:hidden">
        <summary className="cursor-pointer px-4 py-2.5 text-sm text-neutral-600">Menu</summary>
        <nav className="grid grid-cols-2 gap-1 px-3 pb-3 text-sm" aria-label="Mobile">
          {NAV.map(([h, l]) => <Link key={h} href={h} className="rounded-xl px-3 py-2 hover:bg-must-50">{l}</Link>)}
        </nav>
      </details>
    </header>
  );
}
