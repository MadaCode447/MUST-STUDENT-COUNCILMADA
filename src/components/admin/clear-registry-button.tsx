"use client";

import { closeCurrentSemesterAction } from "@/actions/admin";

export function ClearRegistryButton() {
  return (
    <form
      action={closeCurrentSemesterAction}
      onSubmit={(event) => {
        if (!window.confirm("Clear the current active registry? Students will no longer be eligible to vote until a new semester roster is uploaded. The archived semester records will NOT be deleted.")) {
          event.preventDefault();
        }
      }}
    >
      <button className="btn btn-danger btn-sm" type="submit">Clear Current Registry</button>
    </form>
  );
}
