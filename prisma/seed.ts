import { PrismaClient, PositionCategory } from "@prisma/client";
import bcrypt from "bcryptjs";

const db = new PrismaClient();

// Position titles come from the project brief. NO officeholders, results or finances are invented.
const POSITIONS: [string, PositionCategory, string][] = [
  ["President", "EXECUTIVE", "student-council-president"],
  ["Vice President", "EXECUTIVE", "vice-president"],
  ["Financial Controller", "EXECUTIVE", "treasurer"],
  ["Social Welfare", "EXECUTIVE", "social-welfare"],
  ["General Secretary", "EXECUTIVE", "general-secretary"],
  ["Vice General Secretary", "EXECUTIVE", "vice-secretary"],
  ["Academic Affairs Representative", "REPRESENTATIVE", "academic-affairs"],
  ["Sports and Recreation Representative", "REPRESENTATIVE", "sports-recreation"],
  ["Gender and Inclusion Representative", "REPRESENTATIVE", "gender-inclusion"],
  ["Public Relations Officer", "REPRESENTATIVE", "public-relations"],
  ["Entertainment and Events Coordinator", "REPRESENTATIVE", "entertainment-events"],
];

async function main() {
  let order = 10;
  for (const [title, category, slug] of POSITIONS) {
    await db.position.upsert({
      where: { slug },
      update: { title, category },
      create: { title, category, slug, displayOrder: (order += 10) },
    });
  }

  const email = process.env.SEED_ADMIN_EMAIL;
  const pw = process.env.SEED_ADMIN_PASSWORD;
  if (email && pw) {
    await db.user.upsert({
      where: { email: email.toLowerCase() },
      update: {},
      create: {
        email: email.toLowerCase(),
        name: "System Administrator",
        passwordHash: await bcrypt.hash(pw, 12),
        role: "SUPER_ADMIN",
        emailVerifiedAt: new Date(),
        studentVerified: true,
      },
    });
    console.log(`Super admin ready: ${email}`);
  }

  if (process.env.SEED_DEMO === "true") {
    const day = 86400_000;
    const now = Date.now();
    await db.announcement.upsert({
      where: { slug: "demo-welcome" },
      update: {},
      create: {
        title: "[DEMO] Welcome to the Student Council platform",
        slug: "demo-welcome",
        body: "This is demonstration content. Delete it from the admin dashboard before going live.",
        isDemo: true,
        publishedAt: new Date(),
      },
    });
    await db.event.upsert({
      where: { slug: "demo-open-day" },
      update: {},
      create: {
        title: "[DEMO] Sample Student Open Day",
        slug: "demo-open-day",
        description: "Demonstration event to show how events, RSVP and capacity work.",
        venue: "Demo venue",
        organizer: "Demo organiser",
        startsAt: new Date(now + 14 * day),
        endsAt: new Date(now + 14 * day + 4 * 3600_000),
        capacity: 50,
        status: "PUBLISHED",
        isDemo: true,
      },
    });
    await db.campaign.upsert({
      where: { slug: "demo-campaign" },
      update: {},
      create: {
        title: "[DEMO] Sample fundraising campaign",
        slug: "demo-campaign",
        objective: "Demonstration of how a campaign looks.",
        reason: "No real funds are being raised. Donations stay disabled until payment credentials are configured.",
        target: 1000000,
        deadline: new Date(now + 30 * day),
        status: "ACTIVE",
        isDemo: true,
      },
    });
    // A few registry rows so you can register test students locally. Obviously fake.
    for (const n of [1, 2, 3]) {
      await db.studentRegistry.upsert({
        where: { regNumber: `DEMO-000${n}` },
        update: {},
        create: { regNumber: `DEMO-000${n}`, fullName: `Demo Student ${n}`, faculty: "Demo Faculty" },
      });
    }
    console.log("Demo content added (labelled [DEMO]).");
  }
}

main().finally(() => db.$disconnect());
