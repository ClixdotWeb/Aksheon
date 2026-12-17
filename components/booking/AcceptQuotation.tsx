"use client";

import { useState, useTransition } from "react";
import { acceptQuotation } from "@/app/(house)/actions";

/** Accept the house's quotation, from the booking's own page. */
export function AcceptQuotation({ code, className }: { code: string; className: string }) {
  const [note, setNote] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="mt-6">
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const data = new FormData();
            data.set("code", code);
            const r = await acceptQuotation(data);
            setNote(r.message);
          })
        }
        className={`${className} disabled:opacity-60`}
      >
        {pending ? "Accepting" : "Accept the quotation"}
      </button>
      <p role="status" className="mt-4 min-h-6 text-[0.95rem] text-house-gold-deep">
        {note}
      </p>
    </div>
  );
}
