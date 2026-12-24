import Link from "next/link";
import { Icon } from "@/components/Icon";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { Container, Field, Flash, TextArea } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { ClaimReview, StatusBadge } from "@/components/lostfound";
import { claimItemAction, markReturnedAction } from "@/actions/lostfound";
import { CATEGORY_ICON, HELD_BY, firstName } from "@/lib/lostfound";
import { fmtDate } from "@/lib/utils";

export const metadata = { title: "Lost & Found item" };

export default async function ItemPage({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await getUser();
  const item = await db.lostFoundItem.findUnique({ where: { id }, include: { claims: { orderBy: { createdAt: "desc" } } } });
  if (!item) notFound();

  const isOwner = !!user && user.id === item.reporterId;
  const isAdmin = !!user && can(user.role, "lostfound.manage");
  if (item.moderation !== "APPROVED" && !isOwner && !isAdmin) notFound();

  const isFound = item.kind === "FOUND";
  const myClaim = user ? item.claims.find((c) => c.claimantId === user.id) : undefined;
  const open = isFound ? item.status === "FOUND" : item.status === "LOST";
  const returned = item.status === "RETURNED";

  return (
    <Container>
      <Link href="/lost-and-found" className="text-sm font-medium text-must-600 hover:underline">Back to all items</Link>
      <div className="mt-4"><Flash ok={sp.ok} error={sp.error} /></div>

      {item.moderation !== "APPROVED" && (
        <p role="status" className="mb-5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {item.moderation === "REJECTED" ? "This report is hidden from public listings." : "This report is waiting for approval."}
          {item.rejectionReason ? ` Reason: ${item.rejectionReason}` : ""}
        </p>
      )}

      <div className="grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <div className="overflow-hidden rounded-3xl border border-black/5 bg-must-50">
          {item.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={item.imageUrl} alt={item.title} className="aspect-[4/3] w-full object-cover" />
          ) : (
            <div className="grid aspect-[4/3] w-full place-items-center text-7xl text-must-600" aria-hidden="true"><Icon name={CATEGORY_ICON[item.category] ?? "box"} /></div>
          )}
        </div>

        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-full px-2.5 py-1 text-xs font-semibold text-white ${isFound ? "bg-must-600" : "bg-red-600"}`}>{isFound ? "Found" : "Lost"}</span>
            <StatusBadge status={item.status} />
          </div>
          <h1 className="mt-3 text-3xl font-semibold leading-tight sm:text-4xl">{item.title}</h1>
          <p className="mt-4 whitespace-pre-line leading-relaxed text-slate-700">{item.description}</p>

          <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 text-sm">
            <div><dt className="text-slate-500">Category</dt><dd className="inline-flex items-center gap-2 font-medium"><Icon name={CATEGORY_ICON[item.category] ?? "box"} /> {item.category}</dd></div>
            <div><dt className="text-slate-500">{isFound ? "Found at" : "Lost at"}</dt><dd className="font-medium">{item.location}</dd></div>
            <div><dt className="text-slate-500">{isFound ? "Date found" : "Date lost"}</dt><dd className="font-medium">{fmtDate(item.eventDate)}</dd></div>
            <div><dt className="text-slate-500">Reported</dt><dd className="font-medium">{fmtDate(item.createdAt)}</dd></div>
            <div><dt className="text-slate-500">Reported by</dt><dd className="font-medium">{firstName(item.reporterName)}</dd></div>
            {isFound && item.heldBy && <div><dt className="text-slate-500">Item is currently</dt><dd className="font-medium">{HELD_BY[item.heldBy]}</dd></div>}
          </dl>

          {(isOwner || isAdmin) && (
            <div className="mt-6 rounded-2xl border border-black/5 bg-white p-4 text-sm">
              <p className="font-medium">Reporter details (private)</p>
              <p className="mt-1 text-slate-600">{item.reporterName}, <span className="break-all">{item.contact}</span></p>
            </div>
          )}

          {myClaim?.status === "APPROVED" && !isOwner && (
            <div role="status" className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
              <p className="font-semibold">Your request was approved</p>
              <p className="mt-1">Contact {item.reporterName} on <span className="break-all font-medium">{item.contact}</span> to arrange collection.
                {isFound && item.heldBy && <> The item is {HELD_BY[item.heldBy].toLowerCase()}.</>} Bring your student ID.</p>
              {myClaim.reviewNote && <p className="mt-1 text-emerald-800">Note: {myClaim.reviewNote}</p>}
            </div>
          )}

          <div className="mt-6 grid gap-3">
            {returned && (
              <p role="status" className="rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900">
                This item has been returned to its owner. Thank you to everyone involved.
              </p>
            )}
            {!returned && (isOwner || isAdmin) && (
              <form action={markReturnedAction} className="flex flex-wrap gap-3">
                <input type="hidden" name="id" value={item.id} />
                <SubmitButton className="btn btn-ghost" pendingText="Saving…">{isOwner && !isFound ? "I got my item back" : "Mark as returned to owner"}</SubmitButton>
                {isAdmin && <Link href={`/admin/lost-and-found/${item.id}`} className="btn btn-ghost">Manage in admin</Link>}
              </form>
            )}
          </div>
        </div>
      </div>

      {/* Claim or "I found this" form, for signed-in students who did not report the item */}
      {!returned && !isOwner && item.moderation === "APPROVED" && (
        <section id="claim" className="mt-12 scroll-mt-24" aria-labelledby="claim-h">
          {myClaim ? (
            <div className="card !p-5">
              <h2 id="claim-h" className="text-xl font-semibold">Your request</h2>
              <p className="mt-2 text-sm text-slate-600">
                {myClaim.status === "PENDING" && "Sent. The person handling this item is reviewing it. You will be notified."}
                {myClaim.status === "APPROVED" && "Approved. The contact details are shown above."}
                {myClaim.status === "REJECTED" && `This request was not approved.${myClaim.reviewNote ? ` Note: ${myClaim.reviewNote}` : ""}`}
              </p>
            </div>
          ) : open && user ? (
            <div className="card !p-6">
              <h2 id="claim-h" className="text-2xl font-semibold">{isFound ? "I Believe This Is My Item" : "I found this item"}</h2>
              <p className="mt-1 text-sm text-slate-600">
                {isFound
                  ? "Tell the finder who you are and how you can prove it is yours. Your details stay private."
                  : "Tell the owner where the item is and how they can check it is theirs. Your details stay private."}
              </p>
              <form action={claimItemAction} className="mt-5 grid gap-4 md:grid-cols-2">
                <input type="hidden" name="itemId" value={item.id} />
                <Field label="Your full name" name="claimantName" required defaultValue={user.name} />
                {isFound
                  ? <Field label="Student ID (if applicable)" name="studentId" defaultValue={user.regNumber} />
                  : <div className="hidden md:block" />}
                <div className="md:col-span-2">
                  <Field label="Phone or email" name="contact" required defaultValue={user.phone ?? user.email} />
                </div>
                <div className="md:col-span-2">
                  <TextArea label={isFound ? "Proof that this is yours" : "Where is the item and how can the owner confirm?"} name="proof" required rows={4} />
                  <p className="mt-1.5 text-xs text-slate-500">
                    {isFound ? "Mention something only the owner would know: marks, contents, lock screen, serial number." : "For example where you are keeping it and one detail you can describe."}
                  </p>
                </div>
                <div className="md:col-span-2">
                  <SubmitButton pendingText="Sending…">{isFound ? "Send claim" : "Send message"}</SubmitButton>
                </div>
              </form>
            </div>
          ) : open && !user ? (
            <div className="card !p-6 text-center">
              <h2 id="claim-h" className="text-xl font-semibold">{isFound ? "Is this your item?" : "Did you find this item?"}</h2>
              <p className="mt-2 text-sm text-slate-600">Log in with your student account to send a request. This keeps owners and finders safe.</p>
              <Link href="/login" className="btn mt-4">Log in to continue</Link>
            </div>
          ) : (
            <div className="card !p-5">
              <h2 id="claim-h" className="text-xl font-semibold">Not open for requests</h2>
              <p className="mt-2 text-sm text-slate-600">An owner is already being verified for this item.</p>
            </div>
          )}
        </section>
      )}

      {(isOwner || isAdmin) && item.claims.length > 0 && <ClaimReview claims={item.claims} kind={item.kind} />}
    </Container>
  );
}
