# MUST Lost & Found: install guide

Adds a Lost & Found feature to the MUST Student Council site. It follows your existing patterns (Server Actions, Prisma, `requirePermission`, `uploadFile`, `audit`, `notifyUsers`, `rateLimit`, the `ui.tsx` form components and your Tailwind classes).

## 1. Copy the files

Unzip into the **repo root** (where `package.json` is). Folders merge with your existing ones.

**New files (nothing overwritten):**

| File | Purpose |
|---|---|
| `prisma/lost-and-found.schema.txt` | Database block to paste into `schema.prisma` (step 2) |
| `src/lib/lostfound.ts` | Categories, labels, validation helpers |
| `src/actions/lostfound.ts` | All writes: report, claim, review, return, admin actions |
| `src/components/lostfound.tsx` | Status badge, item card, claim review list |
| `src/components/SubmitButton.tsx` | Submit button with loading state |
| `src/app/lost-and-found/page.tsx` | Dashboard, browse, search, filters |
| `src/app/lost-and-found/loading.tsx`, `error.tsx` | Loading and error states |
| `src/app/lost-and-found/report/[kind]/page.tsx` | Report Lost / Report Found forms |
| `src/app/lost-and-found/[id]/page.tsx` | Item page, claim form, claim review |
| `src/app/lost-and-found/mine/page.tsx` | "My reports" for each student |
| `src/app/admin/lost-and-found/page.tsx` | Admin list with filters and quick actions |
| `src/app/admin/lost-and-found/[id]/page.tsx` | Admin edit, hide, claims, return, delete |

**Existing files modified (3 small edits; compare before overwriting if you changed them since):**

| File | Change |
|---|---|
| `src/lib/permissions.ts` | Adds the `lostfound.manage` permission (Super Admin, Welfare Officer, Content Editor) |
| `src/app/admin/layout.tsx` | Adds the "Lost & Found" admin sidebar link |
| `src/components/Header.tsx` | Adds "Lost & Found" under the Students menu |

## 2. Database (new tables only)

Open `prisma/lost-and-found.schema.txt` and paste its whole content at the **end** of `prisma/schema.prisma`. Then:

```bash
npx prisma migrate dev --name add_lost_and_found    # local
npx prisma migrate deploy                           # production (against the production DATABASE_URL)
```

No existing table or column changes. The new models store the student as a plain id, so the `User` model is untouched.

## 3. Photos

Uploads use your existing S3 settings (`S3_*` in `.env`). Without them, reports still work; choosing a photo shows the same "File storage is not configured" message as other pages.

## 4. Try it

1. Log in as a student, open **Students > Lost & Found**, report a found item.
2. Log in as a second student, open that item, press **I Believe This Is My Item**.
3. Back as the first student, open **My reports** (or the item), review the claim and approve it.
4. The second student sees the finder's contact on the item page.
5. Mark it returned. It disappears from the active list (use "Include items already returned" to see it).
6. As an admin (Super Admin, Welfare Officer or Content Editor) open **Admin > Lost & Found**.

## How it works

- **Public:** anyone can browse. Cards show photo, name, description, location, date, status and the reporter's first name only.
- **Signed in:** reporting, claiming and "I found this" need a student account (this ties reports to people, enables spam limits and lets the finder review claims).
- **Private data:** contact details, student IDs and proof are only visible to the reporter, administrators, and (for the reporter's contact) the one student whose request was approved. They are never put in notifications or emails.
- **Statuses:** Lost (still missing), Found (awaiting owner), Claimed (ownership being verified), Returned. Approving a claim on a found item sets Claimed; withdrawing approval sets it back to Found.
- **Lost items:** another student can press "I found this item" to message the owner. The owner approves, which reveals the owner's contact to that student.
- **Moderation:** reports publish immediately. Admins can hide or re-approve any report, edit it, resolve claims, mark it returned or delete it.
- **Anti-spam:** 5 reports/hour per student, 15/hour per IP, 5 claims/hour, one claim per student per item, no duplicate title within 24 hours, 20 open reports per student, and a hidden honeypot field.
- **Audit:** every action is written to your existing audit log (`LOSTFOUND_*`).

## Known limits

- The rate limiter is your in-memory one (see README section 9); swap for Redis/Upstash before relying on it on Vercel.
- This code was written without installing packages or running a build. Run `npm run build` once and fix any small type errors.
- The nested `must-council/` folder in the repo looks like an old partial copy. These files target the repo root.
