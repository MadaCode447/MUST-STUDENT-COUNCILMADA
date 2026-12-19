import { deleteElectionAction } from "@/actions/election-delete";

/** "Danger zone" box for the admin election page. Needs no client JavaScript. */
export function DeleteElection({ id, title, blocked }: { id: string; title: string; blocked: boolean }) {
  return (
    <section className="card mt-8 border-red-100">
      <h2 className="text-lg font-semibold text-red-800">Delete this election</h2>
      <p className="mt-1 text-sm text-slate-600">
        Only unpublished future draft elections with no voting activity may be deleted. Published, started, closed or verified elections are retained for transparency and audit purposes.
        If results were published, they disappear from the public site.
      </p>
      {blocked ? (
        <p className="mt-3 text-sm text-amber-800">This election is published, has started, has voting activity, or has results verification. It is retained and cannot be permanently deleted.</p>
      ) : (
        <form action={deleteElectionAction} className="mt-3 grid gap-3 sm:max-w-md">
          <input type="hidden" name="id" value={id} />
          <div>
            <label className="label" htmlFor="confirmTitle">Type the election title to confirm: <b>{title}</b></label>
            <input id="confirmTitle" name="confirmTitle" className="input" autoComplete="off" required />
          </div>
          <div><button className="btn btn-danger">Delete permanently</button></div>
        </form>
      )}
    </section>
  );
}
