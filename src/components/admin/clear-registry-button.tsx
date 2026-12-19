"use client";

import { closeCurrentSemesterAction } from "@/actions/admin";

export function ClearRegistryButton() {
  return (
    <form
      action={closeCurrentSemesterAction}
      onSubmit={(event) => {
        if (!window.confirm("Close the current semester? Its roster will be archived, not deleted. Elections already assigned to this semester will keep using its saved roster; new elections cannot be created until another semester roster is uploaded.")) {
          event.preventDefault();
        }
      }}
    >
      <button className="btn btn-danger btn-sm" type="submit">Clear Current Registry</button>
    </form>
  );
}
