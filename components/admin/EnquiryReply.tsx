"use client";

import { ActionForm, SubmitButton, Textarea, type Action } from "./forms";

/** Write a reply: it is kept with the enquiry, then opened in the team's email to send. */
export function EnquiryReply({ id, name, action }: { id: string; name: string; action: Action }) {
  return (
    <ActionForm
      action={action}
      reset
      onDone={(r) => {
        const mailto = (r.data as { mailto?: string } | undefined)?.mailto;
        if (r.ok && mailto) window.location.href = mailto;
      }}
      className="flex flex-col gap-3"
    >
      <input type="hidden" name="id" value={id} />
      <Textarea label={`Reply to ${name.split(" ")[0]}`} name="reply" rows={5} placeholder={`Dear ${name.split(" ")[0]},\n\n`} />
      <div>
        <SubmitButton>Reply by email</SubmitButton>
      </div>
    </ActionForm>
  );
}
