import { requireUser } from "@/lib/auth";
import { changePasswordAction, updateProfileAction } from "@/actions/auth";
import { Check, Container, Field, Flash } from "@/components/ui";

export const metadata = { title: "My Profile" };

export default async function Profile({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const q = await searchParams;
  const u = await requireUser();
  return (
    <Container className="max-w-xl">
      <h1 className="text-3xl font-bold">My profile</h1>
      <Flash {...q} />
      <form action={updateProfileAction} encType="multipart/form-data" className="card mt-4 space-y-4">
        <div className="flex items-center gap-4">
          <div className="h-20 w-20 shrink-0 overflow-hidden rounded-full border border-slate-200 bg-slate-100">
            {u.avatarUrl ? <img src={u.avatarUrl} alt="Your profile picture" className="h-full w-full object-cover" /> : <div className="grid h-full w-full place-items-center text-xl font-semibold text-slate-500">{u.name.trim().split(/\\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("")}</div>}
          </div>
          <div className="min-w-0"><p className="font-semibold">Profile picture</p><p className="text-sm text-slate-500">Upload a JPG, PNG or WebP image (maximum 5 MB).</p></div>
        </div>
        <label className="block text-sm font-medium">Choose profile picture<input className="mt-2 block w-full text-sm" type="file" name="avatar" accept="image/jpeg,image/png,image/webp" /></label>
        <p className="text-sm text-slate-500">{u.email} · {u.regNumber}{u.faculty && ` · ${u.faculty}`}</p>
        <Field label="Full name" name="name" defaultValue={u.name} required />
        <Field label="Phone" name="phone" defaultValue={u.phone} />
        <Field label="Programme" name="programme" defaultValue={u.programme} />
        <Field label="Year of study" name="yearOfStudy" type="number" defaultValue={u.yearOfStudy} />
        <Check name="emailNotifications" label="Email me important notifications" defaultChecked={u.emailNotifications} />
        <button className="btn">Save</button>
      </form>
      <form action={changePasswordAction} className="card mt-6 space-y-4"><h2 className="text-lg font-semibold">Change password</h2>
        <Field label="Current password" name="current" type="password" required /><Field label="New password" name="next" type="password" required help="At least 10 characters." />
        <button className="btn">Change password</button></form>
    </Container>
  );
}
