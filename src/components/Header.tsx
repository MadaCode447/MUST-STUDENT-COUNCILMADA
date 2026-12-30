import Link from "next/link";
import { getUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { logoutAction } from "@/actions/auth";
import { isStaff } from "@/lib/permissions";
import { MobileNavigation } from "@/components/MobileNavigation";
import { ChristmasCape } from "@/components/ChristmasCape";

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
  const dashboardHref = user && isStaff(user.role) ? "/admin" : "/dashboard";
  const unreadMessageCount = user ? await (async () => {
    const memberships = await db.conversationMember.findMany({ where: { userId: user.id }, select: { conversationId: true, lastReadAt: true } });
    const counts = await Promise.all(memberships.map((membership) => db.directMessage.count({
      where: { conversationId: membership.conversationId, senderId: { not: user.id }, ...(membership.lastReadAt ? { createdAt: { gt: membership.lastReadAt } } : {}) },
    })));
    return counts.reduce((total, count) => total + count, 0);
  })() : 0;
  const initials = user?.name?.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "U";

  return (
    <header className="site-header brevo-header sticky top-0 z-30">
      <div className="brevo-mainbar mx-auto flex min-h-[82px] max-w-7xl items-center justify-between gap-5 px-4 sm:px-6 lg:px-8">
        <Link href="/" className="brevo-brand group flex min-w-0 shrink-0 items-center" aria-label="MUST Student Council home">
          <span className="brevo-brand-mark relative grid h-12 w-12 shrink-0 place-items-center overflow-visible bg-white p-0">
            <img src="/must-university-logo.svg" alt="Malawi University of Science and Technology crest" className="h-full w-full object-contain" />
            <ChristmasCape />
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
          {user && <Link href="/messages" className="brevo-nav-link"><i className="fa-regular fa-comments mr-1" aria-hidden="true" />Messages{unreadMessageCount > 0 && <span className="ml-1 inline-flex min-w-5 items-center justify-center rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white" aria-label={`${unreadMessageCount} unread messages`}>{unreadMessageCount > 99 ? "99+" : unreadMessageCount}</span>}</Link>}
          <Link href="/elections" className="brevo-nav-link">Elections</Link>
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

          <details className="account-menu">
            <summary className="account-menu-trigger" aria-label={user ? "Open account menu" : "Open sign in menu"}>
              <span className="account-avatar">{user?.avatarUrl ? <img src={user.avatarUrl} alt="" className="h-full w-full rounded-full object-cover" /> : user ? initials : <i className="fa-regular fa-user" aria-hidden="true" />}</span>
              <span className="account-trigger-label">{user ? "My account" : "Account"}</span>
              <i className="fa-solid fa-chevron-down account-chevron" aria-hidden="true" />
            </summary>
            <div className="account-menu-panel">
              {user ? (
                <>
                  <div className="account-menu-identity">
                    <span className="account-avatar account-avatar-large">{user.avatarUrl ? <img src={user.avatarUrl} alt="" className="h-full w-full rounded-full object-cover" /> : initials}</span>
                    <span className="account-identity-copy">
                      <strong>{user.name}</strong>
                      <span>{user.email}</span>
                      <small>{user.role.replace(/_/g, " ")}</small>
                    </span>
                  </div>
                  <div className="account-menu-divider" />
                  <Link href="/dashboard/profile"><i className="fa-regular fa-user" aria-hidden="true" />My account &amp; profile</Link>
                  <Link href="/dashboard/profile"><i className="fa-solid fa-sliders" aria-hidden="true" />Manage details &amp; preferences</Link>
                  <Link href="/dashboard/profile"><i className="fa-solid fa-shield-halved" aria-hidden="true" />Password &amp; security</Link>
                  <Link href="/students"><i className="fa-solid fa-users" aria-hidden="true" />Student directory</Link>
                  <Link href="/messages"><i className="fa-regular fa-comments" aria-hidden="true" />My messages{unreadMessageCount > 0 && <span className="ml-auto rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white">{unreadMessageCount > 99 ? "99+" : unreadMessageCount}</span>}</Link>
                  <Link href="/messages/requests"><i className="fa-solid fa-envelope-open-text" aria-hidden="true" />Message requests</Link>
                  <Link href="/messages/settings"><i className="fa-solid fa-user-shield" aria-hidden="true" />Messaging privacy</Link>
                  <Link href="/tickets"><i className="fa-solid fa-ticket" aria-hidden="true" />My tickets</Link>
                  <Link href={dashboardHref}><i className="fa-solid fa-gauge-high" aria-hidden="true" />Dashboard</Link>
                  <div className="account-menu-divider" />
                  <form action={logoutAction}>
                    <button type="submit" className="account-menu-logout"><i className="fa-solid fa-arrow-right-from-bracket" aria-hidden="true" />Log out</button>
                  </form>
                </>
              ) : (
                <>
                  <div className="account-menu-guest"><strong>Welcome</strong><span>Sign in to manage your student account.</span></div>
                  <Link href="/login"><i className="fa-solid fa-right-to-bracket" aria-hidden="true" />Log in</Link>
                  <Link href="/register"><i className="fa-regular fa-id-card" aria-hidden="true" />Create an account</Link>
                </>
              )}
            </div>
          </details>
        </div>
      </div>
      <MobileNavigation groups={GROUPS} showMessages={Boolean(user)} unreadMessageCount={unreadMessageCount} />
      <div className="sr-only">
        <a href={`mailto:${EMAIL}`}>{EMAIL}</a>
        <a href={`tel:${PHONE.replace(/\\s/g, "")}`}>{PHONE}</a>
      </div>
    </header>
  );
}
