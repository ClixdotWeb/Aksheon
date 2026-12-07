import Link from "next/link";
import { db } from "@/lib/db";
import { getAdmin } from "@/lib/admin/auth";
import { ago } from "@/lib/admin/format";
import { markNotificationsRead } from "@/app/admin/actions";
import { ExternalIcon, PlusIcon } from "./icons";
import { HelpButton, MenuButton, NotificationsBell } from "./Shell";
import { buttonClass } from "./ui";

/**
 * The top bar of every admin page: its title and a line about it, then Add product, View site, the
 * notifications bell, help and settings. Pages may add their own buttons (actions).
 */
export async function PageHeader({ title, subtitle, back, actions }: { title: string; subtitle?: string; back?: { href: string; label: string }; actions?: React.ReactNode }) {
  const admin = await getAdmin();
  const [notes, unread] = await Promise.all([db.notification.findMany({ orderBy: { createdAt: "desc" }, take: 15 }), db.notification.count({ where: { readAt: null } })]);
  const can = (s: string) => admin?.sections.includes(s as never);

  return (
    <>
      <header className="sticky top-0 z-30 print:static print:[&_button]:hidden print:[&_a]:hidden border-b border-(--admin-line) bg-(--admin-canvas)/85 backdrop-blur-md">
        <div className="flex min-h-[4.5rem] items-center gap-3 px-4 md:px-8">
          <MenuButton />
          <div className="min-w-0 flex-1">
            {back && (
              <Link href={back.href} className="inline-flex items-center gap-1 text-[0.76rem] font-medium text-world-muted transition-colors hover:text-world-text">
                <span aria-hidden>‹</span> {back.label}
              </Link>
            )}
            <h1 className="truncate font-display text-[1.65rem] font-light leading-[1.15] text-world-text md:text-[1.85rem]">{title}</h1>
            {subtitle && <p className="hidden truncate text-[0.82rem] text-world-muted sm:block">{subtitle}</p>}
          </div>
          <div className="flex shrink-0 items-center gap-1 md:gap-2">
            {/* Phones keep the title: the two buttons wait for room (a wrapper hides them, as a button's own display would win) */}
            {can("products") && (
              <span className="hidden sm:block">
                <Link href="/admin/products/new" className={buttonClass("primary")}>
                  <PlusIcon className="text-[0.95rem]" /> Add product
                </Link>
              </span>
            )}
            <span className="hidden lg:block">
              <a href="/" target="_blank" rel="noreferrer" className={buttonClass("outline")}>
                View site <ExternalIcon className="text-[0.85rem]" />
              </a>
            </span>
            <span aria-hidden className="mx-1 hidden h-6 w-px bg-(--admin-line) sm:block" />
            <NotificationsBell
              unread={unread}
              markAllRead={markNotificationsRead}
              notes={notes.map((n) => ({ id: n.id, kind: n.kind, title: n.title, body: n.body, href: n.href, when: ago(n.createdAt), unread: !n.readAt }))}
            />
            <span className="hidden sm:block">
              <HelpButton />
            </span>
          </div>
        </div>
      </header>
      {actions && <div className="mx-auto flex w-full max-w-[1500px] flex-wrap items-center justify-end gap-2 px-4 pt-5 md:px-8">{actions}</div>}
    </>
  );
}

/** The page's body: padded the same on every page. */
export function PageBody({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-[1500px] px-4 py-6 md:px-8 md:py-8 ${className}`}>{children}</div>;
}
