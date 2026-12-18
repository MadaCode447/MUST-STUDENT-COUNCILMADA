"use client";

import { useState } from "react";
import Link from "next/link";

type Item = [href: string, label: string];
type Group = { label: string; items: Item[] };

export function MobileNavigation({ groups }: { groups: Group[] }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mobile-navigation xl:hidden">
      <div className="mobile-nav-bar">
        <button type="button" className="mobile-menu-button" aria-expanded={open} aria-controls="mobile-navigation-panel" onClick={() => setOpen((value) => !value)}>
          <span className={"hamburger-icon " + (open ? "is-open" : "")} aria-hidden="true"><i /><i /><i /></span>
          <span>{open ? "Close" : "Menu"}</span>
        </button>
        <span className="mobile-nav-caption">STUDENT COUNCIL</span>
      </div>
      {open && (
        <div id="mobile-navigation-panel" className="mobile-navigation-panel">
          <form action="/search" method="get" role="search" className="mobile-search-form">
            <label className="sr-only" htmlFor="mobile-site-search">Search the website</label>
            <span aria-hidden="true">⌕</span>
            <input id="mobile-site-search" name="q" type="search" placeholder="Search news, events, services..." />
            <button type="submit">Search</button>
          </form>
          <div className="hull-mobile-primary">
            {[
              ["/", "Home"], ["/leadership", "Student Leadership"], ["/news", "News & Updates"],
              ["/events", "Events"], ["/fundraising", "Fundraising"], ["/societies", "Societies"], ["/lost-and-found", "Lost & Found"], ["/feedback", "Contact Us"],
            ].map(([href, label]) => <Link key={href} href={href} onClick={() => setOpen(false)}>{label}<span>↗</span></Link>)}
          </div>
          <div className="mobile-nav-groups">
            {groups.map((group) => (
              <details className="mobile-nav-group" key={group.label}>
                <summary>{group.label}<span aria-hidden="true">＋</span></summary>
                <div className="mobile-nav-group-links">
                  {group.items.map(([href, label]) => (
                    <Link key={href} href={href} onClick={() => setOpen(false)}>{label}<span aria-hidden="true">↗</span></Link>
                  ))}
                </div>
              </details>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
