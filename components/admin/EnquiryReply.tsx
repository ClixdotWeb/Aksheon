"use client";

import { useRef, useState } from "react";
import { ActionForm, SubmitButton, type Action } from "./forms";

/**
 * Write a reply: start from one of the house's openings (or a blank page), and send. It is kept with
 * the enquiry, then opened in the team's email to send (until a mail service is connected).
 */
export function EnquiryReply({ id, name, about, preferredDate, action }: { id: string; name: string; about: string; preferredDate?: string | null; action: Action }) {
  const first = name.split(" ")[0];
  const [text, setText] = useState("");
  const area = useRef<HTMLTextAreaElement>(null);
  const when = preferredDate ? new Date(`${preferredDate}T12:00:00+05:30`).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" }) : "the day you mentioned";
  const sign = "\n\nWarm regards,\nThe House of Akshat Nair";
  const starters: { label: string; body: string }[] = [
    {
      label: "Confirm the appointment",
      body: `Dear ${first},\n\nThank you for writing to the house. We would be delighted to see you on ${when}. Our atelier will be ready for you; please let us know a time that suits you, morning or afternoon.${sign}`,
    },
    {
      label: "Suggest another day",
      body: `Dear ${first},\n\nThank you for your note. ${preferredDate ? `${when} is already reserved` : "Our calendar is full on that day"}, but we could welcome you on [day] at [time]. Would that suit you?${sign}`,
    },
    {
      label: "Ask for details",
      body: `Dear ${first},\n\nThank you for writing to the house. So that we can prepare for you, could you tell us a little more: ${about === "custom-fit" ? "the piece you have in mind, the occasion and its date" : about === "styling" || about === "makeup" ? "the occasion, its date and the city" : "a few more details about what you are looking for"}?${sign}`,
    },
    { label: "Blank", body: `Dear ${first},\n\n${sign}` },
  ];

  return (
    <ActionForm
      action={action}
      reset
      onDone={(r) => {
        const mailto = (r.data as { mailto?: string } | undefined)?.mailto;
        if (r.ok) setText("");
        if (r.ok && mailto) window.location.href = mailto;
      }}
      className="flex flex-col gap-3"
    >
      <input type="hidden" name="id" value={id} />
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-[0.78rem] text-world-muted">Start from:</span>
        {starters.map((s) => (
          <button
            key={s.label}
            type="button"
            onClick={() => {
              setText(s.body);
              requestAnimationFrame(() => {
                const el = area.current;
                if (!el) return;
                el.focus();
                const at = s.body.indexOf("\n\n") + 2;
                el.setSelectionRange(at, at);
              });
            }}
            className="min-h-8 rounded-lg border border-(--admin-line) bg-house-white px-2.5 text-[0.78rem] text-world-text transition-colors hover:border-house-gold-deep/40 hover:bg-house-gold/[0.06]"
          >
            {s.label}
          </button>
        ))}
      </div>
      <label htmlFor={`reply-${id}`} className="sr-only">
        Reply to {first}
      </label>
      <textarea
        ref={area}
        id={`reply-${id}`}
        name="reply"
        rows={6}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={`Write to ${first}…`}
        className="w-full resize-y rounded-[12px] border border-world-text/[0.14] bg-house-white px-4 py-3 text-[0.92rem] leading-relaxed text-world-text outline-none transition-[border-color,box-shadow] placeholder:text-world-muted/60 focus:border-house-gold-deep focus:shadow-[0_0_0_3px_color-mix(in_srgb,var(--house-gold)_24%,transparent)]"
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[0.76rem] text-world-muted">Opens in your email to send, and is kept here with the message.</p>
        <SubmitButton disabled={!text.trim()}>Send reply</SubmitButton>
      </div>
    </ActionForm>
  );
}
