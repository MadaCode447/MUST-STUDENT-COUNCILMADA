import { deleteElectionAction } from "@/actions/election-delete";

/** "Danger zone" box for the admin election page. Needs no client JavaScript. */
export function DeleteElection({ id, title, blocked }: { id: string; title: string; blocked: boolean }) {
  return (
    <section className="card mt-8 border-red-100">
      <h2 className="text-lg font-semibold text-red-800">Delete this election</h2>
      <p className="mt-1 text-sm text-slate-600">
        Permanently removes the election, its positions, candidates and every vote cast. This cannot be undone.
        If results were published, they disappear from the public site.
      </p>
      {blocked ? (
        <p className="mt-3 text-sm text-amber-800">Voting is open right now, so this election cannot be deleted.</p>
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
