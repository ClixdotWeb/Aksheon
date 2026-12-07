"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { addDesignMessage, addDesignVersion, recordApproval, saveQc, saveReferences } from "@/app/admin/(panel)/custom/studio-actions";
import { QC_CHECKS } from "@/lib/admin/constants";
import { ImagesEditor, type Img } from "../editors";
import { ActionForm, SubmitButton } from "../forms";
import { CloseIcon } from "../icons";
import { buttonClass } from "../ui";

/** The piece's drawer: over the board, closed by its button, the shade, or Escape. */
export function DrawerFrame({ title, subtitle, closeHref, children }: { title: string; subtitle: string; closeHref: string; children: React.ReactNode }) {
  const router = useRouter();
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && router.push(closeHref, { scroll: false });
    document.addEventListener("keydown", esc);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", esc);
      document.body.style.overflow = "";
    };
  }, [closeHref, router]);
  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={title}>
      <Link href={closeHref} scroll={false} aria-label="Close" className="absolute inset-0 bg-house-black/40 backdrop-blur-[2px]" />
      <div className="relative flex h-full w-full max-w-6xl flex-col bg-(--admin-canvas) shadow-[-20px_0_60px_-20px_rgba(0,0,0,0.4)]">
        <header className="flex min-h-16 shrink-0 items-center justify-between gap-4 border-b border-(--admin-line) bg-house-white px-6">
          <div className="min-w-0">
            <h2 className="truncate font-display text-[1.5rem] font-light leading-tight">{title}</h2>
            <p className="truncate text-[0.8rem] text-world-muted">{subtitle}</p>
          </div>
          <Link href={closeHref} scroll={false} aria-label="Close" className="flex size-9 shrink-0 items-center justify-center rounded-[10px] text-world-muted hover:bg-world-text/[0.06] hover:text-world-text">
            <CloseIcon />
          </Link>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto p-5 md:p-6">{children}</div>
      </div>
    </div>
  );
}

export function RefsForm({ itemId, refs }: { itemId: string; refs: Img[] }) {
  const [list, setList] = useState(refs);
  return (
    <ActionForm action={saveReferences} className="flex flex-col gap-3">
      <input type="hidden" name="itemId" value={itemId} />
      <input type="hidden" name="references" value={JSON.stringify(list)} />
      <ImagesEditor name="refs-images" label="" defaultValue={refs} onChange={setList} />
      <div>
        <SubmitButton variant="outline" small>
          Save references
        </SubmitButton>
      </div>
    </ActionForm>
  );
}

export type Version = { id: string; version: number; images: string[]; note: string | null; by: string | null; at: string };

/** The designs shown to the client, v1, v2 …; any two side by side; a new one added. */
export function DesignVersions({ itemId, versions }: { itemId: string; versions: Version[] }) {
  const last = versions.length - 1;
  const [a, setA] = useState(Math.max(0, last - 1));
  const [b, setB] = useState(last);
  const [adding, setAdding] = useState(versions.length === 0);
  const [imgs, setImgs] = useState<Img[]>([]);
  const pick = "min-h-8 rounded-lg border border-world-text/[0.14] bg-house-white px-2 text-[0.8rem] outline-none";
  const side = (i: number, set: (n: number) => void) => {
    const v = versions[i];
    return (
      <div className="min-w-0">
        <select value={i} onChange={(e) => set(Number(e.target.value))} aria-label="Version" className={pick}>
          {versions.map((x, k) => (
            <option key={x.id} value={k}>
              v{x.version} · {x.at}
            </option>
          ))}
        </select>
        <div className="mt-2 grid gap-2">
          {v?.images.map((src) => (
            // eslint-disable-next-line @next/next/no-img-element -- a design
            <img key={src} src={src} alt={`Design v${v.version}`} className="aspect-[3/4] w-full rounded-[10px] bg-house-white object-contain" />
          ))}
        </div>
        {v?.note && <p className="mt-2 text-[0.8rem] text-world-muted">{v.note}</p>}
      </div>
    );
  };
  return (
    <div className="flex flex-col gap-4">
      {versions.length > 1 && (
        <div className="grid grid-cols-2 gap-3">
          {side(a, setA)}
          {side(b, setB)}
        </div>
      )}
      {versions.length === 1 && (
        <div className="max-w-xs">
          {side(0, () => {})}
        </div>
      )}
      {adding ? (
        <ActionForm action={addDesignVersion} reset onDone={(r) => r.ok && (setAdding(false), setImgs([]))} className="flex flex-col gap-3 rounded-[12px] border border-(--admin-line) bg-house-white p-3">
          <input type="hidden" name="itemId" value={itemId} />
          <input type="hidden" name="images" value={JSON.stringify(imgs)} />
          <p className="text-[0.84rem] font-medium">Design v{(versions.at(-1)?.version ?? 0) + 1}</p>
          <ImagesEditor name="design-images" label="" onChange={setImgs} />
          <input name="note" placeholder="What changed (e.g. sleeve shortened, motif moved to the back)" className="min-h-9 rounded-lg border border-world-text/[0.14] bg-house-white px-3 text-[0.84rem] outline-none focus:border-house-gold-deep" />
          <div className="flex gap-2">
            <SubmitButton small>Add version</SubmitButton>
            {versions.length > 0 && (
              <button type="button" onClick={() => setAdding(false)} className={buttonClass("ghost", true)}>
                Cancel
              </button>
            )}
          </div>
        </ActionForm>
      ) : (
        <button type="button" onClick={() => setAdding(true)} className={`${buttonClass("outline", true)} self-start`}>
          + New version
        </button>
      )}
    </div>
  );
}

export type Message = { id: string; sender: "HOUSE" | "CUSTOMER"; body: string; channel: string | null; by: string | null; at: string };

/**
 * The design conversation: what the house asked (sent by WhatsApp or email from here) and what the
 * client answered (recorded here), with their approval and its time.
 */
export function DesignThread({ itemId, messages, phone, email, first, approved }: { itemId: string; messages: Message[]; phone: string | null; email: string; first: string; approved: { at: string; via: string } | null }) {
  const [text, setText] = useState("");
  const [via, setVia] = useState("WhatsApp");
  const wa = phone ? `https://wa.me/${phone.replace(/\D/g, "").replace(/^(\d{10})$/, "91$1")}?text=${encodeURIComponent(text)}` : null;
  const mail = `mailto:${email}?subject=${encodeURIComponent("Your design from the House of Akshat Nair")}&body=${encodeURIComponent(text)}`;
  return (
    <div className="flex flex-col gap-4">
      <div className={`flex flex-wrap items-center justify-between gap-3 rounded-[12px] px-4 py-3 ${approved ? "bg-house-moss/[0.09]" : "bg-house-gold/[0.08]"}`}>
        <p className="text-[0.88rem]">{approved ? <span className="font-medium text-house-moss">Approved by {first} · {approved.at} · {approved.via}</span> : <span>Waiting for {first}&rsquo;s approval of the design.</span>}</p>
        <ActionForm action={recordApproval} className="flex items-center gap-2">
          <input type="hidden" name="itemId" value={itemId} />
          {approved ? (
            <>
              <input type="hidden" name="undo" value="1" />
              <SubmitButton variant="ghost" small>
                Withdraw
              </SubmitButton>
            </>
          ) : (
            <>
              <select name="via" value={via} onChange={(e) => setVia(e.target.value)} aria-label="Approved by" className="min-h-8 rounded-lg border border-world-text/[0.14] bg-house-white px-2 text-[0.8rem]">
                {["WhatsApp", "Email", "Phone", "In person"].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
              <SubmitButton small>Record approval</SubmitButton>
            </>
          )}
        </ActionForm>
      </div>

      {messages.length > 0 && (
        <ol className="flex max-h-80 flex-col gap-2.5 overflow-y-auto rounded-[12px] bg-house-white p-3">
          {messages.map((m) => (
            <li key={m.id} className={`max-w-[85%] rounded-[12px] px-3 py-2 text-[0.86rem] ${m.sender === "HOUSE" ? "self-end bg-house-ink text-house-ivory" : "self-start bg-(--admin-canvas)"}`}>
              <p className="whitespace-pre-line leading-relaxed">{m.body}</p>
              <p className={`mt-1 text-[0.68rem] ${m.sender === "HOUSE" ? "text-house-ivory/60" : "text-world-muted"}`}>
                {m.sender === "HOUSE" ? (m.by ?? "The house") : first} · {m.channel ? `${m.channel} · ` : ""}
                {m.at}
              </p>
            </li>
          ))}
        </ol>
      )}

      <ActionForm action={addDesignMessage} reset onDone={(r) => r.ok && setText("")} className="flex flex-col gap-2">
        <input type="hidden" name="itemId" value={itemId} />
        <textarea name="body" rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder={`Ask ${first} for changes, or record what they said…`} className="w-full resize-y rounded-[12px] border border-world-text/[0.14] bg-house-white px-3 py-2 text-[0.88rem] outline-none focus:border-house-gold-deep" />
        <div className="flex flex-wrap items-center gap-2">
          <input type="hidden" name="channel" value={via} />
          {wa && (
            <a href={wa} target="_blank" rel="noreferrer" onClick={(e) => !text.trim() && e.preventDefault()} className={buttonClass("outline", true)}>
              Open in WhatsApp
            </a>
          )}
          <a href={mail} onClick={(e) => !text.trim() && e.preventDefault()} className={buttonClass("outline", true)}>
            Open in email
          </a>
          <span className="ml-auto flex gap-2">
            <SubmitButton name="sender" value="HOUSE" small disabled={!text.trim()}>
              Keep as sent
            </SubmitButton>
            <SubmitButton name="sender" value="CUSTOMER" variant="ghost" small disabled={!text.trim()}>
              Record {first}&rsquo;s reply
            </SubmitButton>
          </span>
        </div>
      </ActionForm>
    </div>
  );
}

type Qc = Partial<Record<keyof typeof QC_CHECKS, boolean>> & { photos?: string[]; by?: string; at?: string };

/** The four checks and a photograph of the finished piece, needed before it may ship. */
export function QcForm({ itemId, qc }: { itemId: string; qc: Qc }) {
  const [checks, setChecks] = useState<Record<string, boolean>>(Object.fromEntries(Object.keys(QC_CHECKS).map((k) => [k, Boolean(qc[k as keyof typeof QC_CHECKS])])));
  const [photos, setPhotos] = useState<Img[]>((qc.photos ?? []).map((src) => ({ src })));
  const missing = [...Object.entries(QC_CHECKS).filter(([k]) => !checks[k]).map(([, l]) => l), ...(photos.length ? [] : ["a photograph"])];
  return (
    <ActionForm action={saveQc} className="flex flex-col gap-3">
      <input type="hidden" name="itemId" value={itemId} />
      <input type="hidden" name="photos" value={JSON.stringify(photos.map((p) => p.src))} />
      <ul className="grid grid-cols-2 gap-2">
        {Object.entries(QC_CHECKS).map(([k, l]) => (
          <li key={k}>
            <label className={`flex min-h-10 cursor-pointer items-center gap-2.5 rounded-[10px] border px-3 text-[0.86rem] transition-colors ${checks[k] ? "border-house-moss/40 bg-house-moss/[0.07]" : "border-(--admin-line) bg-house-white"}`}>
              <input type="checkbox" name={k} checked={checks[k]} onChange={(e) => setChecks((was) => ({ ...was, [k]: e.target.checked }))} className="size-4 accent-[var(--house-moss)]" />
              {l}
            </label>
          </li>
        ))}
      </ul>
      <ImagesEditor name="qc-images" label="Photograph of the finished piece (required to ship)" defaultValue={photos} onChange={setPhotos} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className={`text-[0.8rem] ${missing.length ? "text-house-gold-deep" : "font-medium text-house-moss"}`}>{missing.length ? `Still to do: ${missing.join(", ")}.` : "Passed: it may ship."}</p>
        <SubmitButton variant="outline" small>
          Save check
        </SubmitButton>
      </div>
      {qc.at && <p className="text-[0.72rem] text-world-muted">Last saved by {qc.by}, {new Date(qc.at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" })}.</p>}
    </ActionForm>
  );
}
