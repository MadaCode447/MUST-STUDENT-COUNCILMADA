import Link from "next/link";
import { db } from "@/lib/db";
import { Container, Empty, PageHeader } from "@/components/ui";

export const metadata = { title: "Search" };

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  const term = q.trim().slice(0, 100);
  if (!term) {
    return <><PageHeader title="Search the website" sub="Find news, events, elections, societies and student services." /><Container><Empty>Enter a word or phrase in the search box above to get started.</Empty></Container></>;
  }
  const contains = (value: string) => ({ contains: value, mode: "insensitive" as const });
  const [news, events, campaigns, societies, documents, elections, lostItems] = await Promise.all([
    db.announcement.findMany({ where: { publishedAt: { not: null }, OR: [{ title: contains(term) }, { body: contains(term) }] }, orderBy: { publishedAt: "desc" }, take: 8 }),
    db.event.findMany({ where: { status: "PUBLISHED", OR: [{ title: contains(term) }, { description: contains(term) }, { venue: contains(term) }] }, orderBy: { startsAt: "desc" }, take: 8 }),
    db.campaign.findMany({ where: { status: { in: ["ACTIVE", "CLOSED"] }, OR: [{ title: contains(term) }, { objective: contains(term) }, { reason: contains(term) }] }, take: 8 }),
    db.society.findMany({ where: { status: "APPROVED", OR: [{ name: contains(term) }, { description: contains(term) }, { programme: contains(term) }] }, take: 8 }),
    db.document.findMany({ where: { isPublic: true, OR: [{ title: contains(term) }, { description: contains(term) }] }, orderBy: { publishedAt: "desc" }, take: 8 }),
    db.election.findMany({ where: { isPublished: true, OR: [{ title: contains(term) }, { description: contains(term) }] }, orderBy: { opensAt: "desc" }, take: 8 }),
    db.lostFoundItem.findMany({ where: { moderation: "APPROVED", OR: [{ title: contains(term) }, { description: contains(term) }, { category: contains(term) }, { location: contains(term) }] }, orderBy: { createdAt: "desc" }, take: 8 }),
  ]);
  const total = news.length + events.length + campaigns.length + societies.length + documents.length + elections.length + lostItems.length;
  const sections = [
    { title: "News & announcements", items: news.map((x) => ({ title: x.title, detail: x.category.toLowerCase(), href: "/news/" + x.slug })) },
    { title: "Events", items: events.map((x) => ({ title: x.title, detail: x.venue, href: "/events/" + x.id })) },
    { title: "Fundraising", items: campaigns.map((x) => ({ title: x.title, detail: x.objective, href: "/fundraising/" + x.slug })) },
    { title: "Student societies", items: societies.map((x) => ({ title: x.name, detail: x.programme, href: "/societies/" + x.slug })) },
    { title: "Documents", items: documents.map((x) => ({ title: x.title, detail: x.description, href: x.fileUrl })) },
    { title: "Elections", items: elections.map((x) => ({ title: x.title, detail: x.description, href: "/elections" })) },
    { title: "Lost & Found", items: lostItems.map((x) => ({ title: x.title, detail: x.category + " · " + x.location, href: "/lost-and-found" })) },
  ].filter((section) => section.items.length > 0);
  return (
    <>
      <PageHeader title="Search results" sub={'Results for "' + term + '"'} />
      <Container>
        <p className="mb-6 text-sm text-slate-500">{total} result{total === 1 ? "" : "s"} found</p>
        {total === 0 ? <Empty>No matching public content was found. Try a different search term.</Empty> : (
          <div className="space-y-8">
            {sections.map((section) => (
              <section key={section.title}>
                <h2 className="mb-3 text-xl font-semibold">{section.title}</h2>
                <div className="grid gap-3 sm:grid-cols-2">
                  {section.items.map((item) => (
                    <Link key={item.href + item.title} href={item.href} target={item.href.startsWith("http") ? "_blank" : undefined} rel={item.href.startsWith("http") ? "noreferrer" : undefined} className="card block">
                      <h3 className="font-semibold">{item.title}</h3>
                      {item.detail && <p className="mt-1 line-clamp-2 text-sm text-slate-500">{item.detail}</p>}
                    </Link>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </Container>
    </>
  );
}
