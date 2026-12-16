import Link from "next/link";
import { getUser } from "@/lib/auth";
import { logoutAction } from "@/actions/auth";
import { isStaff } from "@/lib/permissions";
import { ThemeToggle } from "@/components/ThemeToggle";
import { MobileNavigation } from "@/components/MobileNavigation";

const EMAIL = process.env.NEXT_PUBLIC_COUNCIL_EMAIL ?? "studentcouncil@example.com";
const PHONE = process.env.NEXT_PUBLIC_COUNCIL_PHONE ?? "+265 000 000 000";

type Item = [href: string, label: string];
type Group = { label: string; items: Item[] };

// Grouped like the university site: category dropdowns on desktop, stacked sections on mobile.
// TODO(admin): add an About page once the Council writes its mission statement.
const GROUPS: Group[] = [
  { label: "About Us", items: [["/transparency", "Council information"], ["/leadership", "Our leadership"]] },
  { label: "Student Services", items: [["/feedback", "Feedback & welfare"], ["/fundraising", "Student opportunities"], ["/societies", "Societies"], ["/documents", "Documents"], ["/register", "Register to vote"]] },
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
          <span className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-xl bg-[#102a43] p-1 shadow-soft transition duration-300 group-hover:scale-105 sm:h-12 sm:w-12">
            <img
              src="https://www.must.ac.mw/imgs/logo/logo-white.png"
              alt="Malawi University of Science and Technology crest"
              className="h-full w-full object-contain"
            />
          </span>
          <span className="mobile-brand-name text-[15px] font-semibold leading-tight tracking-tight">MUST Student Council</span>
        </Link>

        {/* Desktop dropdowns: open on hover or keyboard focus, no JavaScript needed */}
        <nav className="sydney-desktop-nav hidden items-center lg:flex" aria-label="Main">
          <Link href="/" className="sydney-nav-link">Home</Link>
          <div className="dropdown"><button type="button" className="dropdown-trigger">About Us</button><div className="dropdown-menu">{GROUPS[0].items.map(([h,l])=><Link key={h} href={h} className="dropdown-link">{l}</Link>)}</div></div>
          <Link href="/leadership" className="sydney-nav-link">Student Leadership</Link>
          <Link href="/news" className="sydney-nav-link">News &amp; Updates</Link>
          <Link href="/events" className="sydney-nav-link">Events</Link>
          <div className="dropdown"><button type="button" className="dropdown-trigger">Student Services</button><div className="dropdown-menu">{GROUPS[1].items.map(([h,l])=><Link key={h} href={h} className="dropdown-link">{l}</Link>)}</div></div>
          <Link href="/lost-and-found" className="sydney-nav-link">Lost &amp; Found</Link>
          <Link href="/feedback" className="sydney-nav-link">Contact Us</Link>
        </nav>

        <form action="/search" method="get" role="search" className="site-search-form hidden lg:flex">
          <label className="sr-only" htmlFor="desktop-site-search">Search the website</label>
          <span aria-hidden="true">⌕</span>
          <input id="desktop-site-search" type="search" name="q" placeholder="Search the website..." />
          <button type="submit" aria-label="Submit search">↗</button>
        </form>

        <div className="flex shrink-0 items-center gap-2">
          <ThemeToggle />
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

      <MobileNavigation groups={GROUPS} />
    </header>
  );
}
