import Link from "next/link";
import { db } from "@/lib/db";
import { getAdmin } from "@/lib/admin/auth";
import { ago } from "@/lib/admin/format";
import { markNotificationsRead } from "@/app/admin/actions";
import { ExternalIcon, PlusIcon, SettingsIcon } from "./icons";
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
      <header className="sticky top-0 z-30 print:static print:[&_button]:hidden print:[&_a.rounded-full]:hidden border-b border-world-text/8 bg-world-bg/92 backdrop-blur-md">
        <div className="flex min-h-[4.75rem] items-center gap-3 px-4 md:px-8">
          <MenuButton />
          <div className="min-w-0 flex-1">
            {back && (
              <Link href={back.href} className="label-caps text-[0.56rem] text-world-muted hover:text-world-text">
                ← {back.label}
              </Link>
            )}
            <h1 className="truncate font-display text-[1.7rem] font-light leading-tight text-world-text md:text-[1.95rem]">{title}</h1>
            {subtitle && <p className="hidden truncate text-[0.86rem] text-world-muted sm:block">{subtitle}</p>}
          </div>
          <div className="flex shrink-0 items-center gap-1 md:gap-2">
            {/* Phones keep the title: the two buttons wait for room (a wrapper hides them, as a button's own display would win) */}
            {can("products") && (
              <span className="hidden sm:block">
                <Link href="/admin/products/new" className={buttonClass("primary")}>
                  <PlusIcon className="text-[0.9rem]" /> Add product
                </Link>
              </span>
            )}
            <span className="hidden lg:block">
              <a href="/" target="_blank" rel="noreferrer" className={buttonClass("outline")}>
                View site <ExternalIcon className="text-[0.85rem]" />
              </a>
            </span>
            <NotificationsBell
              unread={unread}
              markAllRead={markNotificationsRead}
              notes={notes.map((n) => ({ id: n.id, kind: n.kind, title: n.title, body: n.body, href: n.href, when: ago(n.createdAt), unread: !n.readAt }))}
            />
            <span className="hidden sm:block">
              <HelpButton />
            </span>
            {can("settings") && (
              <Link href="/admin/settings" aria-label="Settings" className="flex size-10 items-center justify-center rounded-full text-world-text transition-colors hover:bg-world-text/6">
                <SettingsIcon className="text-[1.2rem]" />
              </Link>
            )}
          </div>
        </div>
      </header>
      {actions && <div className="flex flex-wrap items-center justify-end gap-2 px-4 pt-5 md:px-8">{actions}</div>}
    </>
  );
}

/** The page's body: padded the same on every page. */
export function PageBody({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`px-4 py-6 md:px-8 md:py-8 ${className}`}>{children}</div>;
}
