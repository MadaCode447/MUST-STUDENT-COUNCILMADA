import Link from "next/link";
import { notFound } from "next/navigation";
import type { SocietyPost } from "@prisma/client";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { embedFor, LEADER_ROLES, POST_TYPE_LABELS } from "@/lib/societies";
import { Check, Field, FileField, Flash, Select, TextArea } from "@/components/ui";
import { toLocalInput, fmtDateTime } from "@/lib/utils";
import { VideoDirectUpload } from "@/components/VideoDirectUpload";
import { deleteLeaderAction, deleteMediaAction, deletePostAction, saveLeaderAction, saveMediaAction, saveSocietyAction, savePostAction, setSocietyStatusAction } from "@/actions/societies";

function PostForm({ societyId, post }: { societyId: string; post?: SocietyPost }) {
  return (
    <form action={savePostAction} className="grid gap-3 md:grid-cols-2">
      <input type="hidden" name="societyId" value={societyId} />
      {post && <input type="hidden" name="id" value={post.id} />}
      <Select label="Type" name="type" options={Object.entries(POST_TYPE_LABELS)} defaultValue={post?.type ?? "ANNOUNCEMENT"} />
      <Field label="Title" name="title" required defaultValue={post?.title} />
      <Field label="Event or meeting date and time" name="eventDate" type="datetime-local" defaultValue={post?.eventDate ? toLocalInput(post.eventDate) : ""} help="Required for events and meetings. Local Malawi time." />
      <Field label="End date and time (optional)" name="eventEnd" type="datetime-local" defaultValue={post?.eventEnd ? toLocalInput(post.eventEnd) : ""} />
      <Field label="Location (optional)" name="location" defaultValue={post?.location} />
      <div className="md:col-span-2"><TextArea label="Description" name="body" rows={5} defaultValue={post?.body} /></div>

      <div className="md:col-span-2">
        <label className="label" htmlFor={`images-${post?.id ?? "new"}`}>Images (JPG, PNG or WebP, up to 5 MB each, max 8 at once)</label>
        <input id={`images-${post?.id ?? "new"}`} type="file" name="images" multiple accept="image/jpeg,image/png,image/webp" className="input" />
      </div>
      {post && post.imageUrls.length > 0 && (
        <div className="md:col-span-2 grid grid-cols-3 gap-3 sm:grid-cols-5">
          {post.imageUrls.map((url) => (
            <label key={url} className="space-y-1 text-xs">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={url} alt="" className="aspect-square w-full rounded-lg object-cover" />
              <span className="flex items-center gap-1"><input type="checkbox" name="removeImage" value={url} /> Remove</span>
            </label>
          ))}
        </div>
      )}

      <div className="md:col-span-2 grid gap-3 md:grid-cols-2">
        <Field label="Video link (YouTube, Vimeo, or direct MP4/WebM)" name="videoUrl" placeholder="https://www.youtube.com/watch?v=…" />
        <div>
          <label className="label" htmlFor={`video-${post?.id ?? "new"}`}>Or upload a video (MP4 or WebM, max 45 MB)</label>
          <VideoDirectUpload id={`video-${post?.id ?? "new"}`} target="videoUrl" />
        </div>
      </div>
      {post?.videoUrl && <div className="md:col-span-2"><Check label="Remove the current video" name="removeVideo" /></div>}

      <div className="md:col-span-2"><button className="btn">{post ? "Save changes" : "Publish post"}</button></div>
    </form>
  );
}

export default async function AdminSociety({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; error?: string }> }) {
  await requirePermission("societies.manage");
  const { id } = await params;
  const sp = await searchParams;
  const soc = await db.society.findUnique({
    where: { id },
    include: {
      leaders: { orderBy: { displayOrder: "asc" } },
      posts: { orderBy: { publishedAt: "desc" } },
      media: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!soc) notFound();

  return (
    <div className="space-y-8">
      <Flash ok={sp.ok} error={sp.error} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/admin/societies" className="text-sm text-slate-500 hover:text-must-600">← All societies</Link>
          <h1 className="mt-1 text-2xl font-semibold">{soc.name}</h1>
          <p className="text-sm text-slate-500">{soc.programme}</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="badge">{soc.status.toLowerCase()}</span>
          {soc.status === "APPROVED" && <Link href={`/societies/${soc.slug}`} className="btn btn-ghost btn-sm">View public page</Link>}
          {soc.status === "PENDING" && (
            <form action={setSocietyStatusAction}><input type="hidden" name="id" value={soc.id} /><input type="hidden" name="status" value="APPROVED" /><button className="btn btn-sm">Approve and publish</button></form>
          )}
        </div>
      </div>

      <section className="card">
        <h2 className="mb-4 text-lg font-semibold">Society details</h2>
        <form action={saveSocietyAction} className="grid gap-3 md:grid-cols-2">
          <input type="hidden" name="id" value={soc.id} />
          <Field label="Society name" name="name" required defaultValue={soc.name} />
          <Field label="Academic programme" name="programme" required defaultValue={soc.programme} />
          <div className="md:col-span-2"><TextArea label="About the society" name="description" rows={5} defaultValue={soc.description} /></div>
          <div className="md:col-span-2"><TextArea label="Objectives and activities" name="objectives" rows={4} defaultValue={soc.objectives} /></div>
          <Field label="Contact person" name="contactName" defaultValue={soc.contactName} />
          <Field label="Contact email" name="contactEmail" type="email" defaultValue={soc.contactEmail} />
          <Field label="Contact phone" name="contactPhone" defaultValue={soc.contactPhone} />
          <div className="md:col-span-2"><FileField label={soc.logoUrl ? "Replace logo" : "Logo"} name="logo" /></div>
          <div className="md:col-span-2"><button className="btn">Save details</button></div>
        </form>
      </section>

      <section className="card">
        <h2 className="mb-4 text-lg font-semibold">Leadership</h2>
        <ul className="space-y-3">
          {soc.leaders.map((l) => (
            <li key={l.id} className="rounded-2xl border border-black/10 p-4">
              <details>
                <summary className="cursor-pointer text-sm"><span className="font-semibold">{l.role}:</span> {l.name}</summary>
                <form action={saveLeaderAction} className="mt-4 grid gap-3 md:grid-cols-2">
                  <input type="hidden" name="societyId" value={soc.id} /><input type="hidden" name="id" value={l.id} />
                  <Select label="Role" name="role" options={LEADER_ROLES.map((r) => [r, r] as [string, string])} defaultValue={l.role} />
                  <Field label="Name" name="name" required defaultValue={l.name} />
                  <Field label="Email" name="email" type="email" defaultValue={l.email} />
                  <Field label="Phone" name="phone" defaultValue={l.phone} />
                  <Field label="Display order (lower shows first)" name="displayOrder" type="number" defaultValue={l.displayOrder} />
                  <FileField label="Photo (optional)" name="photo" />
                  <div className="md:col-span-2"><button className="btn btn-sm">Save leader</button></div>
                </form>
              </details>
              <form action={deleteLeaderAction} className="mt-3"><input type="hidden" name="societyId" value={soc.id} /><input type="hidden" name="id" value={l.id} /><button className="btn btn-danger btn-sm">Remove</button></form>
            </li>
          ))}
        </ul>
        <details className="mt-4">
          <summary className="cursor-pointer text-sm font-medium text-must-600">+ Add a leader</summary>
          <form action={saveLeaderAction} className="mt-4 grid gap-3 md:grid-cols-2">
            <input type="hidden" name="societyId" value={soc.id} />
            <Select label="Role" name="role" options={LEADER_ROLES.map((r) => [r, r] as [string, string])} />
            <Field label="Name" name="name" required />
            <Field label="Email" name="email" type="email" />
            <Field label="Phone" name="phone" />
            <FileField label="Photo (optional)" name="photo" />
            <div className="md:col-span-2"><button className="btn btn-sm">Add leader</button></div>
          </form>
        </details>
      </section>

      <section className="card">
        <h2 className="mb-4 text-lg font-semibold">Posts, events and updates</h2>
        <details className="rounded-2xl border border-black/10 p-4">
          <summary className="cursor-pointer text-sm font-medium text-must-600">+ New post</summary>
          <div className="mt-4"><PostForm societyId={soc.id} /></div>
        </details>
        <ul className="mt-6 space-y-3">
          {soc.posts.length === 0 && <li className="text-sm text-slate-500">No posts yet.</li>}
          {soc.posts.map((p) => (
            <li key={p.id} className="rounded-2xl border border-black/10 p-4">
              <details>
                <summary className="cursor-pointer text-sm">
                  <span className="badge mr-2">{POST_TYPE_LABELS[p.type]}</span>
                  <span className="font-semibold">{p.title}</span>
                  <span className="ml-2 text-slate-500">{fmtDateTime(p.eventDate ?? p.publishedAt)}</span>
                </summary>
                <div className="mt-4"><PostForm societyId={soc.id} post={p} /></div>
              </details>
              <form action={deletePostAction} className="mt-3"><input type="hidden" name="societyId" value={soc.id} /><input type="hidden" name="id" value={p.id} /><button className="btn btn-danger btn-sm">Delete post</button></form>
            </li>
          ))}
        </ul>
      </section>

      <section className="card">
        <h2 className="mb-4 text-lg font-semibold">Photos and videos</h2>
        <form action={saveMediaAction} className="grid gap-3 md:grid-cols-2">
          <input type="hidden" name="societyId" value={soc.id} />
          <Select label="Type" name="kind" options={[["PHOTO", "Photo"], ["VIDEO", "Video"]]} defaultValue="PHOTO" />
          <Field label="Caption (optional)" name="caption" />
          <div>
            <label className="label" htmlFor="media-file">Photo file (JPG, PNG or WebP, up to 4 MB)</label>
            <input id="media-file" type="file" name="file" accept="image/jpeg,image/png,image/webp" className="input" />
          </div>
          <Field label="Or a video link (YouTube, Vimeo, MP4/WebM)" name="videoLink" />
          <div className="md:col-span-2">
            <label className="label" htmlFor="media-video">Or upload a video (MP4 or WebM, max 45 MB). The link fills in above when it finishes.</label>
            <VideoDirectUpload id="media-video" target="videoLink" />
          </div>
          <div className="md:col-span-2"><button className="btn btn-sm">Add to gallery</button></div>
        </form>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {soc.media.length === 0 && <p className="text-sm text-slate-500">The gallery is empty.</p>}
          {soc.media.map((m) => {
            const embed = embedFor(m.url);
            return (
              <div key={m.id} className="space-y-2">
                {m.kind === "PHOTO" ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={m.url} alt={m.caption ?? ""} className="aspect-square w-full rounded-xl object-cover" />
                ) : embed?.kind === "iframe" ? (
                  <iframe src={embed.src} title={m.caption ?? "Video"} className="aspect-video w-full rounded-xl" allowFullScreen />
                ) : embed?.kind === "file" ? (
                  <video src={embed.src} controls className="aspect-video w-full rounded-xl bg-black" />
                ) : <p className="text-sm text-red-700">Unsupported video link.</p>}
                <p className="text-xs text-slate-500">{m.caption ?? (m.kind === "PHOTO" ? "Photo" : "Video")}</p>
                <form action={deleteMediaAction}><input type="hidden" name="societyId" value={soc.id} /><input type="hidden" name="id" value={m.id} /><button className="btn btn-danger btn-sm">Delete</button></form>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
