"use client";

import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useId, useRef, useState, useTransition } from "react";
import type { ActionResult } from "@/lib/admin/result";
import { toast } from "./toast";
import { DateField } from "./DateField";
import { buttonClass, type ButtonVariant } from "./ui";

// Forms for the admin. Every save goes through ActionForm: it sends the form to a server action,
// shows the answer as a toast and any field's problem under that field, asks first where asked
// (deleting, refunding), and follows the action's redirect.

export type Action = (form: FormData) => Promise<ActionResult>;

const Errors = createContext<Record<string, string>>({});
const Pending = createContext(false);

export function ActionForm({
  action,
  confirm,
  onDone,
  reset,
  className = "",
  children,
  id,
}: {
  action: Action;
  /** Ask before sending: the question, and how the button reads. */
  confirm?: { title: string; body?: string; label?: string; danger?: boolean };
  onDone?: (r: ActionResult) => void;
  /** Clear the form after a successful save. */
  reset?: boolean;
  className?: string;
  children: React.ReactNode;
  id?: string;
}) {
  const router = useRouter();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const [asking, setAsking] = useState<FormData | null>(null);
  const form = useRef<HTMLFormElement>(null);

  const send = (data: FormData) =>
    start(async () => {
      let r: ActionResult | undefined;
      try {
        r = await action(data);
      } catch (e) {
        // A redirect from the action is not a failure: the router is already on its way.
        if (e && typeof e === "object" && "digest" in e && String((e as { digest: unknown }).digest).startsWith("NEXT_")) return;
        r = { ok: false, message: "Something went wrong. Please try again." };
      }
      if (!r) return;
      setErrors(r.errors ?? {});
      toast(r.message, r.ok);
      if (r.ok && reset) form.current?.reset();
      onDone?.(r);
      if (r.ok && r.redirect) router.push(r.redirect);
      if (!r.ok && r.errors) {
        const first = Object.keys(r.errors)[0];
        form.current?.querySelector<HTMLElement>(`[name="${CSS.escape(first)}"]`)?.focus();
      }
    });

  return (
    <Errors value={errors}>
      <Pending value={pending}>
        <form
          ref={form}
          id={id}
          noValidate
          className={className}
          aria-busy={pending}
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
            if (confirm) setAsking(data);
            else send(data);
          }}
        >
          {children}
        </form>
        {confirm && (
          <ConfirmDialog
            open={asking !== null}
            {...confirm}
            onCancel={() => setAsking(null)}
            onConfirm={() => {
              if (asking) send(asking);
              setAsking(null);
            }}
          />
        )}
      </Pending>
    </Errors>
  );
}

/** Whether the surrounding ActionForm is saving. */
export const useSaving = () => useContext(Pending);

export function SubmitButton({ children, variant = "primary", small, className = "", name, value, disabled }: { children: React.ReactNode; variant?: ButtonVariant; small?: boolean; className?: string; name?: string; value?: string; disabled?: boolean }) {
  const pending = useSaving();
  return (
    <button type="submit" name={name} value={value} disabled={pending || disabled} className={buttonClass(variant, small, className)}>
      {pending ? <span className="size-3 animate-spin rounded-full border border-current border-t-transparent" aria-hidden /> : null}
      {children}
    </button>
  );
}

/** One button that runs one action (with hidden values), e.g. "Mark in stock". */
export function ActionButton({
  action,
  values = {},
  children,
  variant = "outline",
  small = true,
  confirm,
  className = "",
  title,
}: {
  action: Action;
  values?: Record<string, string>;
  children: React.ReactNode;
  variant?: ButtonVariant;
  small?: boolean;
  confirm?: { title: string; body?: string; label?: string; danger?: boolean };
  className?: string;
  title?: string;
}) {
  return (
    <ActionForm action={action} confirm={confirm} className="inline-flex">
      {Object.entries(values).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <SubmitButton variant={variant} small={small} className={className}>
        {title ? <span className="sr-only">{title}</span> : null}
        {children}
      </SubmitButton>
    </ActionForm>
  );
}

// ── Confirm ─────────────────────────────────────────────────────────────────

export function ConfirmDialog({
  open,
  title,
  body,
  label = "Confirm",
  danger,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  body?: string;
  label?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      aria-labelledby={`${id}-t`}
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
      onClick={(e) => e.target === ref.current && onCancel()}
      className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-2xl border border-(--admin-line) bg-house-white p-0 text-world-text shadow-[0_30px_80px_-30px_rgba(0,0,0,0.55)] backdrop:bg-house-black/45 backdrop:backdrop-blur-[2px]"
    >
      <div className="p-6">
        <p id={`${id}-t`} className="font-display text-[1.5rem] font-light leading-snug">
          {title}
        </p>
        {body && <p className="mt-2 text-[0.92rem] leading-relaxed text-world-muted">{body}</p>}
        <div className="-mx-6 -mb-6 mt-6 flex justify-end gap-2 rounded-b-2xl border-t border-(--admin-line) bg-(--admin-canvas)/60 px-6 py-4">
          <button type="button" onClick={onCancel} className={buttonClass("ghost")}>
            Cancel
          </button>
          <button type="button" autoFocus onClick={onConfirm} className={buttonClass(danger ? "danger" : "primary")}>
            {label}
          </button>
        </div>
      </div>
    </dialog>
  );
}

// ── Fields ──────────────────────────────────────────────────────────────────

export const inputClass =
  "min-h-10 w-full rounded-[10px] border border-world-text/[0.14] bg-house-white px-3.5 text-[0.9rem] text-world-text shadow-[0_1px_1px_rgba(22,18,14,0.03)] outline-none transition-[border-color,box-shadow] duration-200 placeholder:text-world-muted/60 hover:border-world-text/25 focus:border-house-gold-deep focus:shadow-[0_0_0_3px_color-mix(in_srgb,var(--house-gold)_24%,transparent)] aria-[invalid=true]:border-house-oxblood disabled:opacity-60";

export function Field({ label, name, hint, children, className = "" }: { label: string; name: string; hint?: string; children: React.ReactNode; className?: string }) {
  const error = useContext(Errors)[name];
  return (
    <div className={className}>
      <label htmlFor={`f-${name}`} className="mb-1.5 block text-[0.8rem] font-medium text-world-text/80">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`f-${name}-error`} className="mt-1.5 text-[0.8rem] text-house-oxblood">
          {error}
        </p>
      ) : hint ? (
        <p className="mt-1.5 text-[0.78rem] text-world-muted">{hint}</p>
      ) : null}
    </div>
  );
}

const useFieldProps = (name: string) => {
  const error = useContext(Errors)[name];
  return { id: `f-${name}`, name, "aria-invalid": Boolean(error), "aria-describedby": error ? `f-${name}-error` : undefined };
};

export function Input({ label, name, hint, className, ...props }: { label: string; name: string; hint?: string; className?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const p = useFieldProps(name);
  if (props.type === "date")
    return (
      <Field label={label} name={name} hint={hint} className={className}>
        <DateField id={p.id} name={name} label={label} defaultValue={String(props.defaultValue ?? "")} invalid={p["aria-invalid"]} />
      </Field>
    );
  return (
    <Field label={label} name={name} hint={hint} className={className}>
      <input {...p} {...props} className={inputClass} />
    </Field>
  );
}

export function Textarea({ label, name, hint, className, rows = 4, ...props }: { label: string; name: string; hint?: string; className?: string } & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const p = useFieldProps(name);
  return (
    <Field label={label} name={name} hint={hint} className={className}>
      <textarea {...p} rows={rows} {...props} className={`${inputClass} py-2.5 leading-relaxed`} />
    </Field>
  );
}

export function Select({
  label,
  name,
  hint,
  className,
  options,
  placeholder,
  ...props
}: { label: string; name: string; hint?: string; className?: string; options: readonly (readonly [string, string])[]; placeholder?: string } & React.SelectHTMLAttributes<HTMLSelectElement>) {
  const p = useFieldProps(name);
  return (
    <Field label={label} name={name} hint={hint} className={className}>
      <select {...p} {...props} className={`${inputClass} appearance-none bg-[length:0.7rem] bg-[right_0.9rem_center] bg-no-repeat pr-9`} style={{ backgroundImage: CHEVRON }}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </Field>
  );
}
export const CHEVRON = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 8' fill='none' stroke='%2316120e' stroke-width='1.3'%3E%3Cpath d='m1 1.5 5 5 5-5'/%3E%3C/svg%3E")`;

/** An on/off switch, sent as "on" when on. */
export function Toggle({ label, name, defaultChecked, hint, onChange }: { label: string; name: string; defaultChecked?: boolean; hint?: string; onChange?: (on: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4 py-1">
      <span>
        <span className="block text-[0.9rem] font-medium text-world-text">{label}</span>
        {hint && <span className="mt-0.5 block text-[0.8rem] text-world-muted">{hint}</span>}
      </span>
      <span className="relative mt-0.5 inline-flex shrink-0">
        <input type="checkbox" name={name} defaultChecked={defaultChecked} onChange={(e) => onChange?.(e.target.checked)} className="peer sr-only" />
        <span className="h-5 w-9 rounded-full bg-world-text/15 transition-colors duration-200 peer-checked:bg-house-ink peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-house-gold-deep" />
        <span className="absolute left-0.5 top-0.5 size-4 rounded-full bg-house-white shadow-[0_1px_3px_rgba(0,0,0,0.25)] transition-transform duration-200 peer-checked:translate-x-4" />
      </span>
    </label>
  );
}

export function Checkbox({ label, name, value, defaultChecked }: { label: string; name: string; value?: string; defaultChecked?: boolean }) {
  return (
    <label className="flex min-h-9 cursor-pointer items-center gap-2.5 text-[0.9rem] text-world-text">
      <input type="checkbox" name={name} value={value} defaultChecked={defaultChecked} className="size-4 rounded accent-[var(--house-ink)]" />
      {label}
    </label>
  );
}

/** A grid of fields: one column on phones, two from tablets. */
export function FieldGrid({ children, cols = 2 }: { children: React.ReactNode; cols?: 2 | 3 }) {
  return <div className={`grid gap-5 ${cols === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>{children}</div>;
}
