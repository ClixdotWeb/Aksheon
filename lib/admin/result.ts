// What every admin action answers: done (with a line for the toast) or not (with the reason, and the
// fields to correct). Shared by the actions and the forms that show their answers.

export type ActionResult = {
  ok: boolean;
  message: string;
  /** Field name → what is wrong with it, shown under the field. */
  errors?: Record<string, string>;
  /** Where to go once done (a new record's page). */
  redirect?: string;
  /** Anything else the form needs back (e.g. an uploaded file's address). */
  data?: unknown;
};

export const ok = (message: string, extra: Partial<ActionResult> = {}): ActionResult => ({ ok: true, message, ...extra });
export const fail = (message: string, errors?: Record<string, string>): ActionResult => ({ ok: false, message, errors });

/** Runs an action's body, turning a thrown error into a failure the form can show. */
export async function attempt(run: () => Promise<ActionResult>): Promise<ActionResult> {
  try {
    return await run();
  } catch (e) {
    // Next's redirects and not-founds are thrown on purpose: let them through.
    if (e && typeof e === "object" && "digest" in e && typeof (e as { digest?: unknown }).digest === "string" && /^NEXT_/.test((e as { digest: string }).digest)) throw e;
    const message = e instanceof Error ? e.message : "Something went wrong.";
    if (/Unique constraint/i.test(message)) return fail("That value is already used by another record.");
    console.error("[admin]", e);
    return fail(message.length < 160 && !/prisma|sqlite|invocation/i.test(message) ? message : "Something went wrong. Please try again.");
  }
}

// ── Reading a submitted form ────────────────────────────────────────────────

export class FormReader {
  errors: Record<string, string> = {};
  constructor(private form: FormData) {}

  /** Trimmed text; "" when absent. */
  text(name: string, opts: { required?: string; max?: number } = {}): string {
    const v = String(this.form.get(name) ?? "").trim();
    if (opts.required && !v) this.errors[name] = opts.required;
    else if (opts.max && v.length > opts.max) this.errors[name] = `Keep it under ${opts.max} characters.`;
    return v;
  }
  /** Text, or null when empty. */
  optional(name: string): string | null {
    return this.text(name) || null;
  }
  /** A whole number (rupees, stock, days). */
  int(name: string, opts: { required?: string; min?: number; max?: number } = {}): number | null {
    const raw = this.text(name).replace(/[₹,\s]/g, "");
    if (!raw) {
      if (opts.required) this.errors[name] = opts.required;
      return null;
    }
    const n = Number(raw);
    if (!Number.isFinite(n) || !Number.isInteger(n)) {
      this.errors[name] = "Use a whole number.";
      return null;
    }
    if (opts.min !== undefined && n < opts.min) this.errors[name] = `Use ${opts.min} or more.`;
    if (opts.max !== undefined && n > opts.max) this.errors[name] = `Use ${opts.max} or less.`;
    return n;
  }
  bool(name: string): boolean {
    const v = this.form.get(name);
    return v === "on" || v === "true" || v === "1";
  }
  oneOf<T extends string>(name: string, allowed: readonly T[], fallback: T): T {
    const v = this.text(name) as T;
    return allowed.includes(v) ? v : fallback;
  }
  email(name: string, required = "Please give an email address."): string {
    const v = this.text(name, { required });
    if (v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) this.errors[name] = "That email address does not look right.";
    return v.toLowerCase();
  }
  slug(name: string, from: string): string {
    const v = this.text(name) || from;
    const s = v.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    if (!s && v) this.errors[name] = "Use letters or numbers in the address.";
    return s;
  }
  date(name: string): Date | null {
    const v = this.text(name);
    if (!v) return null;
    // Dates and times typed in the admin are India's.
    const d = new Date(/^d{4}-d{2}-d{2}$/.test(v) ? `${v}T00:00:00+05:30` : /^d{4}-d{2}-d{2}Td{2}:d{2}$/.test(v) ? `${v}:00+05:30` : v);
    if (Number.isNaN(d.getTime())) {
      this.errors[name] = "That date does not look right.";
      return null;
    }
    return d;
  }
  all(name: string): string[] {
    return this.form.getAll(name).map((v) => String(v)).filter(Boolean);
  }
  get failed() {
    return Object.keys(this.errors).length > 0;
  }
  failure(message = "Please check the highlighted fields.") {
    return fail(message, this.errors);
  }
}
