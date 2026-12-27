import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { deletePositionAction, removeOfficeholderAction, saveOfficeholderAction, savePositionAction } from "@/actions/admin";
import { Check, enumOptions, Field, FileField, Flash, Select, TextArea } from "@/components/ui";
import { toLocalInput } from "@/lib/utils";

export default async function AdminPositions({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const q = await searchParams;
  await requirePermission("positions.manage");
  const positions = await db.position.findMany({ orderBy: [{ displayOrder: "asc" }, { title: "asc" }], include: { holders: { orderBy: { termStart: "desc" } } } });
  return (
    <>
      <h1 className="text-2xl font-bold">Positions & officeholders</h1>
      <Flash {...q} />
      <details className="card mt-4"><summary className="cursor-pointer font-semibold">+ Add a position</summary>
        <form action={savePositionAction} className="mt-3 grid gap-3 md:grid-cols-2">
          <Field label="Title" name="title" required />
          <Select label="Category" name="category" options={enumOptions(["EXECUTIVE", "REPRESENTATIVE", "FACULTY", "OTHER"])} />
          <Field label="Faculty (for faculty-specific posts)" name="faculty" />
          <Field label="Display order" name="displayOrder" type="number" defaultValue={100} />
          <div className="md:col-span-2"><TextArea label="Summary" name="summary" rows={2} /></div>
          <div className="md:col-span-2"><TextArea label="Responsibilities" name="responsibilities" /></div>
          <Check name="isActive" label="Visible on the website" defaultChecked /><div><button className="btn">Add position</button></div>
        </form></details>

      <div className="mt-6 space-y-4">
        {positions.map((p) => (
          <div key={p.id} className="card">
            <div className="flex items-center justify-between gap-2"><h2 className="text-lg font-semibold">{p.title} {!p.isActive && <span className="badge">hidden</span>}</h2>
              <form action={deletePositionAction}><input type="hidden" name="id" value={p.id} /><button className="btn btn-danger btn-sm">Delete</button></form></div>
            <details className="mt-2"><summary className="cursor-pointer text-sm text-must-600">Edit position</summary>
              <form action={savePositionAction} className="mt-2 grid gap-3 md:grid-cols-2"><input type="hidden" name="id" value={p.id} />
                <Field label="Title" name="title" defaultValue={p.title} required />
                <Select label="Category" name="category" defaultValue={p.category} options={enumOptions(["EXECUTIVE", "REPRESENTATIVE", "FACULTY", "OTHER"])} />
                <Field label="Faculty" name="faculty" defaultValue={p.faculty} /><Field label="Display order" name="displayOrder" type="number" defaultValue={p.displayOrder} />
                <div className="md:col-span-2"><TextArea label="Summary" name="summary" rows={2} defaultValue={p.summary} /></div>
                <div className="md:col-span-2"><TextArea label="Responsibilities" name="responsibilities" defaultValue={p.responsibilities} /></div>
                <Check name="isActive" label="Visible" defaultChecked={p.isActive} /><div><button className="btn">Save</button></div></form></details>

            <h3 className="mt-4 text-sm font-semibold">Officeholders</h3>
            {p.holders.map((h) => (
              <details key={h.id} className="mt-1 rounded border border-slate-200 p-2 text-sm"><summary className="cursor-pointer">{h.name} {h.isCurrent ? "(current)" : "(former)"}</summary>
                <form action={saveOfficeholderAction} className="mt-2 grid gap-3 md:grid-cols-2"><input type="hidden" name="id" value={h.id} /><input type="hidden" name="positionId" value={p.id} />
                  <Field label="Name" name="name" defaultValue={h.name} required /><FileField label="Photo (replace)" name="photo" />
                  <Field label="Term start" name="termStart" type="date" defaultValue={toLocalInput(h.termStart).slice(0, 10)} required /><Field label="Term end" name="termEnd" type="date" defaultValue={h.termEnd ? toLocalInput(h.termEnd).slice(0, 10) : ""} />
                  <Field label="Email" name="email" defaultValue={h.email} /><Field label="Phone" name="phone" defaultValue={h.phone} />
                  <div className="md:col-span-2"><TextArea label="Biography" name="bio" defaultValue={h.bio} rows={3} /></div>
                  <div className="md:col-span-2"><TextArea label="Personal saying / statement" name="statement" defaultValue={h.statement} rows={2} /></div>
                  <div className="md:col-span-2"><TextArea label="Achievements" name="achievements" defaultValue={h.achievements} rows={3} /></div>
                  <div className="md:col-span-2"><TextArea label="What I intend to improve during my term" name="priorities" defaultValue={h.priorities} rows={4} /></div>
                  <Check name="contactApproved" label="Contact details approved for public display" defaultChecked={h.contactApproved} /><Check name="featured" label="Feature on homepage" defaultChecked={h.featured} />
                  <Check name="isCurrent" label="Current officeholder" defaultChecked={h.isCurrent} /><div><button className="btn btn-sm">Save</button></div></form>
                <form action={removeOfficeholderAction} className="mt-2"><input type="hidden" name="id" value={h.id} /><button className="btn btn-danger btn-sm">Remove officeholder</button></form>
              </details>
            ))}
            <details className="mt-2"><summary className="cursor-pointer text-sm text-must-600">+ Add / replace officeholder</summary>
              <form action={saveOfficeholderAction} className="mt-2 grid gap-3 md:grid-cols-2"><input type="hidden" name="positionId" value={p.id} />
                <Field label="Name" name="name" required /><FileField label="Photo" name="photo" />
                <Field label="Term start" name="termStart" type="date" required /><Field label="Term end" name="termEnd" type="date" />
                <Field label="Email" name="email" /><Field label="Phone" name="phone" />
                <div className="md:col-span-2"><TextArea label="Biography" name="bio" rows={3} /></div>
                <div className="md:col-span-2"><TextArea label="Personal saying / statement" name="statement" rows={2} /></div>
                <div className="md:col-span-2"><TextArea label="Achievements" name="achievements" rows={3} /></div>
                <div className="md:col-span-2"><TextArea label="What I intend to improve during my term" name="priorities" rows={4} /></div>
                <Check name="contactApproved" label="Contact details approved for public display" /><Check name="featured" label="Feature on homepage" />
                <Check name="isCurrent" label="Current officeholder" defaultChecked /><div><button className="btn btn-sm">Add</button></div></form></details>
          </div>
        ))}
      </div>
    </>
  );
}
