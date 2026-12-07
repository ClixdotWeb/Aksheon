"use client";

import { useState } from "react";
import { ActionForm, SubmitButton, type Action } from "./forms";

/** Accept or decline an early order request, with a word for the client; the reply then opens in email. */
export function EarlyAnswer({ id, name, action }: { id: string; name: string; action: Action }) {
  const [open, setOpen] = useState(false);
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="inline-flex min-h-8 items-center rounded-lg bg-house-gold/15 px-3 text-[0.78rem] font-medium text-house-gold-deep ring-1 ring-inset ring-house-gold/30 hover:bg-house-gold/25">
        Answer
      </button>
    );
  return (
    <ActionForm
      action={action}
      onDone={(r) => {
        const mailto = (r.data as { mailto?: string } | undefined)?.mailto;
        if (r.ok && mailto) window.location.href = mailto;
      }}
      className="flex w-[16rem] flex-col gap-2 whitespace-normal"
    >
      <input type="hidden" name="id" value={id} />
      <textarea name="reply" rows={3} placeholder={`A word for ${name.split(" ")[0]} (needed to decline)`} className="w-full rounded-[10px] border border-world-text/[0.14] bg-house-white px-3 py-2 text-[0.84rem] outline-none focus:border-world-text" />
      <div className="flex gap-1.5">
        <SubmitButton small name="decision" value="ACCEPTED">
          Accept
        </SubmitButton>
        <SubmitButton small variant="outline" name="decision" value="DECLINED">
          Decline
        </SubmitButton>
        <button type="button" onClick={() => setOpen(false)} className="ml-auto text-[0.78rem] text-world-muted hover:text-world-text">
          Cancel
        </button>
      </div>
    </ActionForm>
  );
}
