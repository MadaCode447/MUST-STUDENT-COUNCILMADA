# MUST Student Council Platform

Full-stack web app for the Malawi University of Science and Technology Student Council: leadership pages, secure online elections, events + RSVP, fundraising, news, complaints, documents, financial transparency, student accounts and a role-based admin dashboard.

**Stack:** Next.js 15 (App Router, Server Actions) · TypeScript · Tailwind CSS · PostgreSQL + Prisma · JWT cookie sessions (jose) + bcrypt · S3-compatible storage · SMTP email · PayChangu payments.

> ## Read this first: status
> This code was written in an environment with **no internet package installs and no PostgreSQL**, so it has **never been compiled or run**. All 65 source files pass a syntax check, but expect to fix a few type errors or typos on first `npm run build`. Payment endpoints are written from the provider's public documentation and **have not been tested against a live account**. Everything below marked **TODO** needs a decision or credentials from you or the university.

---

## 1. Architecture

```
Browser ──► Next.js (Vercel / Node)
             ├─ Server Components  → read data (Prisma) and render pages
             ├─ Server Actions     → every write (src/actions/*), each checks auth + permission
             ├─ Route handlers     → payment webhook, cron reminders, analytics beacon
             └─ lib/               → auth, RBAC, voting tallies, storage, mail, payments, audit
                     │
                     ├─► PostgreSQL (Neon / Supabase / any)     ← all data
                     ├─► S3-compatible bucket (R2/S3/Supabase)  ← photos, PDFs
                     ├─► SMTP provider                          ← email
                     └─► PayChangu                              ← Airtel Money, TNM Mpamba, banks
```

Key rules: no secret ever reaches the browser; every server action re-checks the user and permission server-side (middleware is only a cheap first gate); roles are re-read from the DB on each request so deactivation/demotion is immediate.

## 2. Site map

| Public | Student (login) | Admin (role-based) |
|---|---|---|
| `/` home · `/leadership` · `/elections` · `/elections/[id]` · `/events` · `/events/[id]` · `/fundraising` · `/fundraising/[slug]` · `/news` · `/news/[slug]` · `/feedback` · `/feedback/track` · `/hostels` · `/hostels/[id]` · `/documents` · `/transparency` · `/login` · `/register` · `/verify` | `/dashboard` (status, notifications, elections, RSVPs) · `/dashboard/profile` | `/admin` · `users` · `registry` · `positions` · `events` (+RSVP list, attendance, gallery, cancel) · `announcements` · `campaigns` (+donations) · `elections` (+candidates, results) · `documents` · `finance` · `feedback` · `analytics` · `audit` |

## 3. Database design (`prisma/schema.prisma`)

- **Identity:** `User` (role, verification flags), `StudentRegistry` (official enrolment list), `EmailToken`
- **Leadership:** `Position` → `Officeholder` (term, bio, photo, contact-approved flag)
- **Events:** `Event` → `EventRsvp` (unique per student, capacity/waitlist, attendance), `EventPhoto`
- **Content:** `Announcement`, `Document`, `FinancialReport` → `FinancialLine`
- **Fundraising:** `Campaign` → `CampaignUpdate`, `Donation` (PENDING→CONFIRMED only via verified webhook or manual record)
- **Elections:** `Election` → `ElectionPosition` → `Candidate`; **`VoteRecord`** (who voted) and **`Ballot`** (what was chosen) are kept apart
- **Operations:** `Feedback`, `Notification`, `AuditLog`, `PageView`

### How voting stays secure and private
1. **Eligibility:** account must have a verified email **and** a registration number matching an active row in `StudentRegistry` (import the Registrar's list in Admin → Student registry). Faculty-specific posts only accept that faculty.
2. **One vote per position:** `VoteRecord` has a database-level unique key `(electionPositionId, voterId)`. The vote is cast in a single transaction, so double-clicks and parallel requests cannot create a second vote.
3. **Secret ballot:** `Ballot` has no voter id, no timestamp and a random UUID, so a database reader cannot link a choice to a voter by joining or by insertion order. The audit log records *that* a vote happened, never *what*. Admins only ever see aggregate counts.
4. **Integrity:** once voting opens, dates, positions and candidates are locked. Results need **two different commissioners** (one verifies, another publishes). Reading confidential complaints is itself logged.
5. **Abstentions** are recorded as a `VoteRecord` with no `Ballot`.

*Known limit:* someone with full database write access and server access could still tamper with data. For high-stakes elections, add an independent observer and DB-level access controls (see section 9).

### Roles (RBAC, `src/lib/permissions.ts`)
`SUPER_ADMIN` (all) · `ELECTORAL_COMMISSIONER` · `TREASURER` · `EVENTS_OFFICER` · `CONTENT_EDITOR` · `WELFARE_OFFICER` (only role besides super admin that sees confidential complaints) · `STUDENT`.

## 4. Install and run locally

Requirements: **Node.js 20+**, **PostgreSQL 14+** (or a free Neon/Supabase database), Git.

```bash
cd must-council
npm install
cp .env.example .env        # then edit .env (see below)
npx prisma migrate dev --name init   # creates all tables
npm run db:seed             # positions + first admin (+ labelled demo data if SEED_DEMO=true)
npm run dev                 # http://localhost:3000
```

Minimum `.env` to start: `DATABASE_URL`, `AUTH_SECRET` (`openssl rand -base64 48`), `APP_URL`, `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`. Log in at `/login` with the seeded admin, then change the password.

## 5. Connecting the database

- **Local Postgres:** create a database (`createdb must_council`) and set `DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/must_council?schema=public"`.
- **Hosted (recommended):** create a free project on Neon or Supabase, copy the connection string into `DATABASE_URL`. Use the *pooled* URL for the running app and, if the provider gives a separate "direct" URL, use it for migrations.
- Apply schema changes: `npx prisma migrate dev` (local) · `npx prisma migrate deploy` (production).

## 6. Configure the integrations

| Feature | What to set | Without it |
|---|---|---|
| **Email** (verification, reminders) | `SMTP_*`, `MAIL_FROM` (Brevo, Mailgun, Gmail app-password, or MUST's SMTP) | Dev: links print in the server console. **Production: students cannot verify, so SMTP is required.** |
| **File storage** (photos, PDFs) | `S3_*` (Cloudflare R2 has a free tier; S3, Supabase Storage also work) | Admin uploads show an error; everything else works. Document links can be pasted instead. |
| **Payments** | `PAYCHANGU_SECRET_KEY`, `PAYCHANGU_WEBHOOK_SECRET`, and register webhook URL `https://YOUR-DOMAIN/api/payments/webhook` | Donate form is replaced by "payments not enabled". **No payment is ever simulated.** Treasurer can still record bank/cash receipts manually. |
| **Email domain rule** | `ALLOWED_EMAIL_DOMAINS` | **TODO: confirm the real MUST student email domain with ICT.** Default `must.ac.mw` is a guess. |
| **Scheduled reminders** | `CRON_SECRET`; `vercel.json` already calls `/api/cron/reminders` hourly | No event/election reminders. On other hosts, call that URL hourly with header `Authorization: Bearer $CRON_SECRET`. |

Payments: PayChangu aggregates Airtel Money, TNM Mpamba, cards and banks behind one merchant account. You need MUST/Council approval and a merchant account. **Check `src/lib/payments.ts` against PayChangu's current docs** (endpoint paths, webhook signature header name) before go-live and test with their sandbox. To use another provider, re-implement the three functions in that file.

## 7. Deploy online (Vercel + Neon)

1. Push the project to a private GitHub repo.
2. Create a Neon (or Supabase) Postgres database.
3. In Vercel: **Add New → Project → import the repo**. Add every variable from `.env.example` (production values; `APP_URL` = your final https URL; set `SEED_DEMO` to `false`).
4. Run migrations once from your computer against the production DB: `DATABASE_URL="<prod url>" npx prisma migrate deploy` then `DATABASE_URL="<prod url>" npm run db:seed` (this creates your admin).
5. Deploy, add your custom domain, and confirm HTTPS works.
6. Register the PayChangu webhook URL, then run a small real test donation.

Any Node host (VPS, Render, Railway) works too: `npm run build && npm start`, behind HTTPS.

## 8. Maintain and update (for future administrations)

Everything routine is done in the **Admin dashboard, no code needed**: add/replace officeholders (Positions), post news, run events, run fundraising, upload documents, review complaints, create elections and approve candidates, change roles.

**Start of each academic year / election:**
1. Import the Registrar's student list (Admin → Student registry).
2. Promote the new officers' accounts to the right roles (Admin → Students & roles); demote the outgoing ones.
3. Mark previous officeholders "former" and add the new ones.

**Technical upkeep:** `npm outdated` / `npm update` monthly; `npx prisma migrate deploy` after schema changes; rotate `AUTH_SECRET` and API keys if anyone with access leaves (rotating `AUTH_SECRET` logs everyone out).
**Backups:** enable automatic daily backups with your database provider (Neon and Supabase both offer point-in-time restore), and additionally take a `pg_dump` before every election and store it offline. **Test a restore at least once.**

## 9. Security notes and recommended hardening

Built in: bcrypt (cost 12) hashes, httpOnly/SameSite/secure cookies, zod validation, Prisma parameterised queries (no raw user SQL), React output escaping, CSP and other security headers, upload type/size checks with generated filenames, login/registration/vote/feedback rate limits, generic login errors, audit log, per-role permissions checked in every action.

Before real elections:
- **Replace the in-memory rate limiter** (`src/lib/rate-limit.ts`) with Redis/Upstash. On Vercel each serverless instance has separate memory.
- Add a password-reset flow and optional 2FA for admin accounts.
- Restrict DB access: separate DB user for the app, no direct human write access in production, and consider a read-only role for auditors.
- Get the university's sign-off on the voter-eligibility process and on handling student personal data (Malawi Data Protection Act 2024).
- Penetration-test the voting flow.

## 10. Placeholders and demo data

- Seed data is clearly tagged **[DEMO]**. No real officials, results or financial records are included. Positions are created **vacant**. Delete demo content from the admin pages before launch.
- Brand colours (`tailwind.config.ts`), logo ("SC" badge in `Header.tsx`), welcome text on the home page, contact details and social links (`Footer.tsx`) are placeholders. Replace with MUST's official identity.
- Position responsibilities text must be filled in by the Council.

## 11. Code map

```
prisma/            schema.prisma, seed.ts
src/actions/       auth, vote, events, donate, feedback, admin (all mutations)
src/lib/           auth, permissions, elections, payments, storage, mail, notify, audit, rate-limit, utils
src/app/           public pages, /dashboard, /admin/*, /api/{payments/webhook,cron/reminders,track}
src/components/    Header, Footer, ui (forms, flash, progress), Tracker
```

## 12. Not yet built (honest list)

Password reset · 2FA · live push/SMS/WhatsApp notifications (email + in-app only; `notifyUsers` is the single place to add more) · CSV export of RSVPs/donations · image resizing · automated tests · multi-language. Each is a contained addition.


## Hostel Assessment & Accommodation Guide

The SRC hostel directory is available at `/hostels`. Staff access is permission-based under Admin → Hostel Assessment. Public hostel photos use the normal `S3_BUCKET`; inspection evidence must use a separate private bucket configured as `S3_PRIVATE_BUCKET`. The private bucket must not allow anonymous reads or public object URLs. Inspection evidence is delivered only through the authenticated `/api/hostel-evidence/[key]` route.

Hostel database changes are additive Prisma migrations under `prisma/migrations/20261222*_hostel*`. Apply them to an isolated preview database and test the feature before production rollout. Do not run the migrations directly against production before the preview build and access-control checks pass.
