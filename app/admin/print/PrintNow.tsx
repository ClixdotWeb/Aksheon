"use client";

import { useEffect } from "react";
import { buttonClass } from "@/components/admin/ui";

/** Opens the print dialog once the page is drawn; a button to print again, hidden on paper. */
export function PrintNow({ count }: { count: number }) {
  useEffect(() => {
    if (!count) return;
    const t = setTimeout(() => window.print(), 400);
    return () => clearTimeout(t);
  }, [count]);
  return (
    <div className="flex justify-center gap-3 border-b border-house-ink/10 py-4 print:hidden">
      <button type="button" onClick={() => window.print()} className={buttonClass("primary")}>
        Print {count > 1 ? `all ${count}` : ""}
      </button>
      <button type="button" onClick={() => window.close()} className={buttonClass("outline")}>
        Close
      </button>
    </div>
  );
}
