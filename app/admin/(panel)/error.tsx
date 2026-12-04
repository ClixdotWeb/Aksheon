"use client";

import { ErrorState, buttonClass } from "@/components/admin/ui";

// A page that could not be read: say so, and offer to try again.
export default function AdminError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="px-4 py-10 md:px-8">
      <ErrorState
        title="This page could not be loaded"
        body={error.digest ? `Please try again. If it keeps happening, quote reference ${error.digest}.` : "Please try again in a moment."}
        action={
          <button type="button" onClick={reset} className={buttonClass("primary")}>
            Try again
          </button>
        }
      />
    </div>
  );
}
