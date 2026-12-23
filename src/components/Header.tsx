import Link from "next/link";
import { getUser } from "@/lib/auth";
import { logoutAction } from "@/actions/auth";
import { isStaff } from "@/lib/permissions";
import { MobileNavigation } from "@/components/MobileNavigation";

const EMAIL = "studentcouncil@must.ac.mw";
const PHONE = "+265998 657 432";

type Item = [href: string, label: string];
type Group = { label: string; items: Item[] };

const GROUPS: Group[] = [
  { label: "About Us", items: [["/transparency", "Council information"], ["/leadership", "Our leadership"]] },
  { label: "Student Services", items: [["/feedback", "Feedback & welfare"], ["/societies", "Societies"], ["/welfare", "Accommodation & welfare"], ["/hostels", "Hostel Assessment & Guide"], ["/academic-affairs", "Academic Affairs"], ["/documents", "Documents"], ["/register", "Register to vote"]] },
];

export async function Header() {
  const user = await getUser();
  return (
    <header className="site-header brevo-header sticky top-0 z-30">
      <div className="brevo-mainbar mx-auto flex min-h-[82px] max-w-7xl items-center justify-between gap-5 px-4 sm:px-6 lg:px-8">
        <Link href="/" className="brevo-brand group flex min-w-0 shrink-0 items-center" aria-label="MUST Student Council home">
          <span className="brevo-brand-mark grid h-12 w-12 shrink-0 place-items-center overflow-hidden bg-white p-0">
            <img src="/must-university-logo.svg" alt="Malawi University of Science and Technology crest" className="h-full w-full object-contain" />
          </span>
        </Link>

        <nav className="brevo-desktop-nav hidden items-center xl:flex" aria-label="Main navigation">
          <Link href="/" className="brevo-nav-link">Home</Link>
          <div className="brevo-dropdown">
            <button type="button" className="brevo-nav-link brevo-dropdown-trigger">About Us</button>
            <div className="brevo-dropdown-menu">
              {GROUPS[0].items.map(([href, label]) => <Link key={href} href={href}>{label}</Link>)}
            </div>
          </div>
          <Link href="/leadership" className="brevo-nav-link">Leadership</Link>
          <Link href="/news" className="brevo-nav-link">News</Link>
          <Link href="/events" className="brevo-nav-link">Events</Link>
          <div className="brevo-dropdown">
            <button type="button" className="brevo-nav-link brevo-dropdown-trigger">Explore</button>
            <div className="brevo-dropdown-menu brevo-dropdown-menu-wide">
              <Link href="/fundraising">Fundraising</Link>
              <Link href="/societies">Societies</Link>
              <Link href="/lost-and-found">Lost &amp; Found</Link>
              <Link href="/feedback">Contact Us</Link>
              <div className="brevo-dropdown-divider" />
              {GROUPS[1].items.map(([href, label]) => <Link key={href} href={href}>{label}</Link>)}
            </div>
          </div>
        </nav>

        <div className="brevo-header-actions flex shrink-0 items-center gap-2">
          <form action="/search" method="get" role="search" className="brevo-search-form hidden 2xl:flex">
            <label className="sr-only" htmlFor="brevo-site-search">Search the website</label>
            <input id="brevo-site-search" type="search" name="q" placeholder="Search" />
            <button type="submit" aria-label="Submit search"><i className="fa-solid fa-magnifying-glass" aria-hidden="true" /></button>
          </form>
          {user ? (
            <>
              <Link className="brevo-login-link inline-flex" href="/tickets">My Tickets</Link>
              <Link className="brevo-login-link inline-flex" href={isStaff(user.role) ? "/admin" : "/dashboard"}>Dashboard</Link>
              <form action={logoutAction}><button className="brevo-register-button" type="submit">Log out</button></form>
            </>
          ) : (
            <>
              <Link className="brevo-login-link brevo-auth-button brevo-login-button" href="/login">Log in</Link>
              <Link className="brevo-register-button brevo-auth-button" href="/register">Register</Link>
            </>
          )}
        </div>
      </div>
      <MobileNavigation groups={GROUPS} />
      <div className="sr-only">
        <a href={`mailto:${EMAIL}`}>{EMAIL}</a>
        <a href={`tel:${PHONE.replace(/\\s/g, "")}`}>{PHONE}</a>
      </div>
    </header>
  );
}
