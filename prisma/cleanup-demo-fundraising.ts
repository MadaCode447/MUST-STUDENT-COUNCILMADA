// Removes DEMO fundraising campaigns (isDemo = true) and every donation recorded against them.
// Dry run by default. Nothing is deleted unless you add --yes.
//
//   npx tsx --env-file=.env prisma/cleanup-demo-fundraising.ts          (shows what would be deleted)
//   npx tsx --env-file=.env prisma/cleanup-demo-fundraising.ts --yes    (deletes it)
//
// Real campaigns (isDemo = false) and their donations are never touched.
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();
const apply = process.argv.includes("--yes");

async function main() {
  const demo = await db.campaign.findMany({
    where: { isDemo: true },
    select: { id: true, title: true, slug: true, status: true, _count: { select: { donations: true, updates: true } } },
  });

  if (demo.length === 0) {
    console.log("No demo campaigns found. Nothing to delete.");
    return;
  }

  const ids = demo.map((c) => c.id);
  const donations = await db.donation.findMany({
    where: { campaignId: { in: ids } },
    select: { status: true, amount: true, channel: true, donorName: true, createdAt: true },
  });
  const confirmed = donations.filter((d) => d.status === "CONFIRMED");
  const total = confirmed.reduce((n, d) => n + Number(d.amount), 0);

  console.log("Demo campaigns to delete:");
  for (const c of demo) {
    console.log(`  - ${c.title} (${c.slug}), status ${c.status}, ${c._count.donations} donation(s), ${c._count.updates} update(s)`);
  }
  console.log(`Donations to delete: ${donations.length} total, ${confirmed.length} confirmed (MWK ${total.toLocaleString()})`);

  if (!apply) {
    console.log("\nDRY RUN: nothing was deleted. Re-run with --yes to delete these records.");
    return;
  }

  // Donations have no cascade on delete, so remove them first. Campaign updates cascade automatically.
  const [d, c] = await db.$transaction([
    db.donation.deleteMany({ where: { campaignId: { in: ids } } }),
    db.campaign.deleteMany({ where: { id: { in: ids } } }),
  ]);
  console.log(`\nDeleted ${d.count} donation(s) and ${c.count} demo campaign(s).`);
}

main()
  .catch((e) => {
    console.error("Cleanup failed:", e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
