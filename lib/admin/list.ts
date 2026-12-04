// A table's state lives in its address (?page=2&sort=total&dir=desc&q=…&status=PAID): read here, on the
// server, so paging, sorting, filtering and search all happen in the database.

export type SearchParams = Record<string, string | string[] | undefined>;
export type ListState<S extends string> = {
  page: number;
  pageSize: number;
  skip: number;
  take: number;
  sort: S;
  dir: "asc" | "desc";
  q: string;
  get: (name: string) => string;
  params: Record<string, string>;
};

export const PAGE_SIZES = [10, 25, 50, 100] as const;

export function readList<S extends string>(sp: SearchParams, sorts: readonly S[], defaultSort: S, defaultDir: "asc" | "desc" = "desc"): ListState<S> {
  const params: Record<string, string> = {};
  for (const [k, v] of Object.entries(sp)) {
    const value = Array.isArray(v) ? v[0] : v;
    if (value) params[k] = value;
  }
  const get = (name: string) => params[name] ?? "";
  const pageSize = (PAGE_SIZES as readonly number[]).includes(Number(get("size"))) ? Number(get("size")) : 25;
  const page = Math.max(1, Math.floor(Number(get("page")) || 1));
  const sort = (sorts as readonly string[]).includes(get("sort")) ? (get("sort") as S) : defaultSort;
  const dir = get("dir") === "asc" ? "asc" : get("dir") === "desc" ? "desc" : defaultDir;
  return { page, pageSize, skip: (page - 1) * pageSize, take: pageSize, sort, dir, q: get("q").trim(), get, params };
}

/** A date range from ?from=YYYY-MM-DD&to=YYYY-MM-DD (India's days), for a Prisma where. */
export function dateRange(from: string, to: string): { gte?: Date; lt?: Date } | undefined {
  const range: { gte?: Date; lt?: Date } = {};
  if (/^\d{4}-\d{2}-\d{2}$/.test(from)) range.gte = new Date(`${from}T00:00:00+05:30`);
  if (/^\d{4}-\d{2}-\d{2}$/.test(to)) range.lt = new Date(new Date(`${to}T00:00:00+05:30`).getTime() + 86_400_000);
  return range.gte || range.lt ? range : undefined;
}

/** Rows as CSV, quoted where needed. */
export function toCsv(rows: (string | number | null | undefined)[][]): string {
  return rows
    .map((r) =>
      r
        .map((c) => {
          const s = c === null || c === undefined ? "" : String(c);
          return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
        })
        .join(","),
    )
    .join("\n");
}
