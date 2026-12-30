"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Icon, type IconName } from "@/components/Icon";

type Item = [href: string, label: string];
type Group = { label: string; items: Item[] };

const NAV_ICONS: Record<string, IconName> = { "/": "home", "/leadership": "users", "/news": "newspaper", "/events": "calendar", "/elections": "vote", "/tickets": "ticket", "/fundraising": "wallet", "/societies": "users", "/lost-and-found": "folder", "/feedback": "message", "/welfare": "bed", "/hostels": "building", "/academic-affairs": "graduation-cap", "/documents": "file", "/register": "vote", "/transparency": "circle-info", "/messages": "message" };

const PRIMARY: Item[] = [
  ["/", "Home"],
  ["/leadership", "Student Leadership"],
  ["/news", "News & Updates"],
  ["/events", "Events"],
  ["/elections", "Elections"],
  ["/tickets", "My Tickets"],
  ["/messages", "My Messages"],
  ["/fundraising", "Fundraising"],
  ["/societies", "Societies"],
  ["/lost-and-found", "Lost & Found"],
  ["/feedback", "Contact Us"],
];

export function MobileNavigation({ groups, showMessages = false, unreadMessageCount = 0 }: { groups: Group[]; showMessages?: boolean; unreadMessageCount?: number }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const accountMenu = document.querySelector<HTMLDetailsElement>("details.account-menu");
      // Only dismiss when the user clicks outside. Closing on pointerdown
      // inside the menu removes links/buttons before their click action fires.
      if (accountMenu?.open && !accountMenu.contains(target)) accountMenu.open = false;
    };

    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, []);

  return (
    <div className="mobile-navigation xl:hidden">
      <div className="mobile-nav-bar">
        <button type="button" className="mobile-menu-button" aria-expanded={open} aria-controls="mobile-navigation-panel" onClick={() => setOpen((value) => !value)}>
          <span className={"hamburger-icon " + (open ? "is-open" : "")} aria-hidden="true"><i /><i /><i /></span>
          <span>{open ? "Close menu" : "Menu"}</span>
        </button>
        <span className="mobile-nav-caption">STUDENT COUNCIL</span>
      </div>
      {open && (
        <div className="mobile-drawer-layer">
          <button type="button" className="mobile-drawer-backdrop" aria-label="Close navigation menu" onClick={() => setOpen(false)} />
          <aside id="mobile-navigation-panel" className="mobile-navigation-panel" aria-label="Main navigation">
            <div className="mobile-drawer-heading">
              <span>Menu</span>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close menu">×</button>
            </div>
            <form action="/search" method="get" role="search" className="mobile-search-form">
              <label className="sr-only" htmlFor="mobile-site-search">Search the website</label>
              <span aria-hidden="true">⌕</span>
              <input id="mobile-site-search" name="q" type="search" placeholder="Search the website" />
              <button type="submit">Search</button>
            </form>
            <nav className="mobile-drawer-links">
              {PRIMARY.filter(([href]) => href !== "/messages" || showMessages).map(([href, label]) => <Link key={href} href={href} onClick={() => setOpen(false)}><Icon name={NAV_ICONS[href] ?? "folder"} className="mr-3 w-5 text-must-600" />{label}{href === "/messages" && unreadMessageCount > 0 && <span className="ml-auto mr-2 min-w-5 rounded-full bg-rose-600 px-1.5 py-0.5 text-center text-[10px] font-bold leading-none text-white">{unreadMessageCount > 99 ? "99+" : unreadMessageCount}</span>}<Icon name="chevron-right" className="text-xs text-slate-400" /></Link>)}
            </nav>
            <div className="mobile-drawer-section-label">MORE SERVICES</div>
            {groups.map((group) => (
              <section className="mobile-nav-group" key={group.label}>
                <h3>{group.label}</h3>
                <nav className="mobile-nav-group-links">
                  {group.items.map(([href, label]) => <Link key={href} href={href} onClick={() => setOpen(false)}><Icon name={NAV_ICONS[href] ?? "folder"} className="mr-3 w-5 text-must-600" />{label}<Icon name="chevron-right" className="ml-auto text-xs text-slate-400" /></Link>)}
                </nav>
              </section>
            ))}
          </aside>
        </div>
      )}
    </div>
  );
}
