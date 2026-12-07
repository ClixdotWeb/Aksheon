"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, useTransition } from "react";
import type { SectionId } from "@/lib/admin/constants";
import { ConfirmDialog } from "./forms";
import * as I from "./icons";
import { toast } from "./toast";

const ICONS: Record<SectionId, (p: { className?: string }) => React.ReactNode> = {
  dashboard: I.DashboardIcon,
  orders: I.OrdersIcon,
  custom: I.CustomIcon,
  payments: I.PaymentsIcon,
  returns: I.ReturnsIcon,
  products: I.ProductsIcon,
  categories: I.CategoriesIcon,
  contents: I.ContentsIcon,
  inventory: I.InventoryIcon,
  shipping: I.ShippingIcon,
  customers: I.CustomersIcon,
  marketing: I.MarketingIcon,
  reports: I.ReportsIcon,
  enquiries: I.EnquiriesIcon,
  settings: I.SettingsIcon,
};

export type NavItem = { id: SectionId; label: string; href: string; badge?: number };

const Drawer = createContext<{ open: boolean; setOpen: (o: boolean) => void }>({ open: false, setOpen: () => {} });

/**
 * The admin's frame: the sidebar (full from laptops, an icon rail on tablets, a drawer on phones)
 * and the page beside it. The page's own top bar opens the drawer on phones (MenuButton).
 */
export function AdminShell({ items, admin, signOut, children }: { items: NavItem[]; admin: { name: string; role: string }; signOut: () => Promise<void>; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  // A new page closes the drawer.
  const [was, setWas] = useState(path);
  if (was !== path) {
    setWas(path);
    setOpen(false);
  }
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", esc);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", esc);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <Drawer value={{ open, setOpen }}>
      <div className="flex min-h-svh">
        {/* Phones: the drawer and its shade */}
        <div aria-hidden={!open} onClick={() => setOpen(false)} className={`fixed inset-0 z-40 bg-house-black/50 transition-opacity duration-300 md:hidden ${open ? "opacity-100" : "pointer-events-none opacity-0"}`} />
        <aside
          aria-label="Admin"
          className={`fixed inset-y-0 left-0 z-50 flex w-[17rem] flex-col print:hidden bg-house-black text-house-champagne transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] md:sticky md:top-0 md:h-svh md:w-[4.5rem] md:translate-x-0 lg:w-60 ${open ? "translate-x-0" : "-translate-x-full"}`}
        >
          <Sidebar items={items} admin={admin} signOut={signOut} onClose={() => setOpen(false)} />
        </aside>
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </Drawer>
  );
}

function Sidebar({ items, admin, signOut, onClose }: { items: NavItem[]; admin: { name: string; role: string }; signOut: () => Promise<void>; onClose: () => void }) {
  const path = usePathname();
  const [asking, setAsking] = useState(false);
  const [leaving, start] = useTransition();
  const isOn = (href: string) => (href === "/admin" ? path === "/admin" : path === href || path.startsWith(`${href}/`));

  return (
    <>
      <div className="flex h-16 shrink-0 items-center justify-between px-5 md:justify-center md:px-0 lg:justify-start lg:px-6">
        <Link href="/admin" aria-label="Akshéon admin, dashboard" className="flex flex-col items-start leading-none">
          {/* The wordmark on tablets would not fit the rail: its "A" alone */}
          <span aria-hidden className="block h-7 w-[8.5rem] md:hidden lg:block" style={MARK("/assets/logo/logo-wordmark.png")} />
          <span aria-hidden className="hidden font-display text-[1.9rem] font-light leading-none text-house-gold md:block lg:hidden">
            A
          </span>
          <span className="label-caps mt-1.5 text-[0.46rem] tracking-[0.34em] text-house-gold/70 md:hidden lg:block">The House · Admin</span>
        </Link>
        <button type="button" onClick={onClose} aria-label="Close menu" className="flex size-10 items-center justify-center rounded-full text-house-champagne/80 hover:text-house-champagne md:hidden">
          <I.CloseIcon className="text-[1.1rem]" />
        </button>
      </div>

      <nav aria-label="Sections" className="min-h-0 flex-1 overflow-y-auto px-3 pb-4 pt-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:px-2.5 lg:px-3">
        {GROUPS.map((g, gi) => {
          const list = items.filter((it) => (g.ids as readonly string[]).includes(it.id));
          if (!list.length) return null;
          return (
            <div key={g.label} className={gi ? "mt-5 md:mt-3 md:border-t md:border-house-champagne/8 md:pt-3 lg:mt-5 lg:border-0 lg:pt-0" : ""}>
              {g.label && <p className="mb-1.5 px-3 text-[0.66rem] font-medium uppercase tracking-[0.14em] text-house-champagne/38 md:sr-only lg:not-sr-only">{g.label}</p>}
              <ul className="flex flex-col gap-px">
                {list.map((item) => {
                  const Icon = ICONS[item.id];
                  const on = isOn(item.href);
                  return (
                    <li key={item.id}>
                      <Link
                        href={item.href}
                        aria-current={on ? "page" : undefined}
                        title={item.label}
                        className={`group relative flex min-h-9 items-center gap-3 rounded-lg px-3 text-[0.875rem] transition-colors duration-200 md:min-h-10 md:justify-center md:px-0 lg:justify-start lg:px-3 ${
                          on
                            ? // Phones (the drawer): a soft highlight. From tablets: a tab cut from the sidebar in the page's own colour, running into the page.
                              "bg-house-champagne/[0.08] text-house-gold-light md:-mr-2.5 md:rounded-r-none md:rounded-l-xl md:pr-2.5 lg:pr-3 md:bg-(--admin-canvas) md:font-medium md:text-house-ink lg:-mr-3"
                            : "text-house-champagne/65 hover:bg-house-champagne/[0.04] hover:text-house-champagne"
                        }`}
                      >
                        {on && (
                          <>
                            {/* the curves where the tab meets the sidebar's edge, above and below */}
                            <span aria-hidden className="pointer-events-none absolute -top-4 right-0 hidden size-4 md:block" style={CURVE_TOP} />
                            <span aria-hidden className="pointer-events-none absolute -bottom-4 right-0 hidden size-4 md:block" style={CURVE_BOTTOM} />
                            <span aria-hidden className="absolute right-3 top-1/2 hidden size-1.5 -translate-y-1/2 rounded-full bg-house-gold-deep lg:block" />
                          </>
                        )}
                        <Icon className={`shrink-0 text-[1.05rem] ${on ? "text-house-gold md:text-house-gold-deep" : "text-house-champagne/50 group-hover:text-house-champagne/80"}`} />
                        <span className="md:sr-only lg:not-sr-only">{item.label}</span>
                        {item.badge ? (
                          <span className="ml-auto inline-flex min-w-5 items-center justify-center rounded-md bg-house-gold/15 group-aria-[current=page]:lg:mr-4 group-aria-[current=page]:lg:bg-house-gold/20 group-aria-[current=page]:lg:text-house-gold-deep px-1.5 text-[0.68rem] font-medium leading-5 tabular-nums text-house-gold-light md:absolute md:right-1 md:top-0.5 md:ml-0 md:min-w-4 md:bg-house-gold md:px-1 md:text-[0.58rem] md:leading-4 md:text-house-black lg:static lg:ml-auto lg:min-w-5 lg:bg-house-gold/15 lg:px-1.5 lg:text-[0.68rem] lg:leading-5 lg:text-house-gold-light">
                            {item.badge > 99 ? "99+" : item.badge}
                            <span className="sr-only"> waiting</span>
                          </span>
                        ) : null}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>

      <div className="shrink-0 border-t border-house-champagne/8 p-3 md:p-2.5 lg:p-3">
        <div className="flex items-center gap-2 md:flex-col lg:flex-row">
          <Link href="/admin/account" title="Your account" className="flex min-w-0 flex-1 items-center gap-3 rounded-lg p-1.5 transition-colors hover:bg-house-champagne/[0.04] md:flex-none lg:flex-1">
            <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-house-gold-light to-house-gold text-[0.78rem] font-medium text-house-black">
              {initials(admin.name)}
            </span>
            <span className="min-w-0 md:sr-only lg:not-sr-only">
              <span className="block truncate text-[0.86rem] text-house-champagne">{admin.name}</span>
              <span className="block text-[0.72rem] text-house-champagne/45">{admin.role}</span>
            </span>
          </Link>
          <button
            type="button"
            onClick={() => setAsking(true)}
            disabled={leaving}
            title={leaving ? "Signing out" : "Sign out"}
            aria-label="Sign out"
            className="flex size-9 shrink-0 items-center justify-center rounded-lg text-house-champagne/55 transition-colors hover:bg-house-champagne/[0.06] hover:text-house-champagne"
          >
            <I.SignOutIcon className="text-[1.05rem]" />
          </button>
        </div>
        <ConfirmDialog
          open={asking}
          title="Sign out of the admin?"
          body="You will need your email and password to come back."
          label="Sign out"
          onCancel={() => setAsking(false)}
          onConfirm={() => {
            setAsking(false);
            start(() => signOut());
          }}
        />
      </div>
    </>
  );
}

const CURVE_TOP: React.CSSProperties = { background: "radial-gradient(circle at 0 0, transparent 15.5px, var(--admin-canvas) 16px)" };
const CURVE_BOTTOM: React.CSSProperties = { background: "radial-gradient(circle at 0 100%, transparent 15.5px, var(--admin-canvas) 16px)" };

/** The sidebar's groups, in order; a section in none of them is not shown. */
const GROUPS = [
  { label: "", ids: ["dashboard"] },
  { label: "Sales", ids: ["orders", "custom", "payments", "returns"] },
  { label: "Catalogue", ids: ["products", "categories", "inventory", "contents"] },
  { label: "Clients", ids: ["customers", "marketing", "enquiries"] },
  { label: "House", ids: ["shipping", "reports", "settings"] },
] as const satisfies readonly { label: string; ids: readonly SectionId[] }[];

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");

const MARK = (src: string): React.CSSProperties => ({
  background: "linear-gradient(100deg, var(--house-gold) 0%, var(--house-gold-light) 50%, var(--house-gold) 100%)",
  maskImage: `url(${src})`,
  WebkitMaskImage: `url(${src})`,
  maskSize: "contain",
  WebkitMaskSize: "contain",
  maskRepeat: "no-repeat",
  WebkitMaskRepeat: "no-repeat",
  maskPosition: "left center",
  WebkitMaskPosition: "left center",
});

/** Phones: opens the sidebar drawer. */
export function MenuButton() {
  const { setOpen } = useContext(Drawer);
  return (
    <button type="button" onClick={() => setOpen(true)} aria-label="Open menu" className="-ml-2 flex size-9 shrink-0 items-center justify-center rounded-[10px] text-world-text hover:bg-world-text/[0.06] md:hidden">
      <I.MenuIcon className="text-[1.25rem]" />
    </button>
  );
}

// ── Top bar pieces ──────────────────────────────────────────────────────────

export type Note = { id: string; kind: string; title: string; body: string | null; href: string | null; when: string; unread: boolean };

function usePopover() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  return { open, setOpen, ref };
}

const iconButton = "relative flex size-9 items-center justify-center rounded-[10px] text-world-text/75 transition-colors hover:bg-world-text/[0.06] hover:text-world-text";
const panel = "absolute right-0 top-12 z-40 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-[14px] border border-(--admin-line) bg-house-white shadow-[0_24px_60px_-28px_rgba(0,0,0,0.4)]";

export function NotificationsBell({ notes, unread, markAllRead }: { notes: Note[]; unread: number; markAllRead: () => Promise<void> }) {
  const { open, setOpen, ref } = usePopover();
  const [pending, start] = useTransition();
  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"} className={iconButton}>
        <I.BellIcon className="text-[1.2rem]" />
        {unread > 0 && <span className="absolute right-0.5 top-0.5 flex min-w-4 items-center justify-center rounded-full bg-house-oxblood px-1 text-[0.58rem] font-medium leading-4 text-house-ivory ring-2 ring-(--admin-canvas)">{unread > 9 ? "9+" : unread}</span>}
      </button>
      {open && (
        <div className={panel}>
          <div className="flex items-center justify-between border-b border-world-text/8 px-4 py-3">
            <p className="text-[0.9rem] font-medium text-world-text">Notifications</p>
            {unread > 0 && (
              <button
                type="button"
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    await markAllRead();
                    toast("All marked as read.");
                  })
                }
                className="text-[0.8rem] text-world-muted underline underline-offset-4 hover:text-world-text"
              >
                Mark all read
              </button>
            )}
          </div>
          {notes.length === 0 ? (
            <p className="px-4 py-10 text-center text-[0.9rem] text-world-muted">You are all caught up.</p>
          ) : (
            <ul className="max-h-[22rem] overflow-y-auto">
              {notes.map((n) => {
                const body = (
                  <>
                    <span className={`mt-1.5 size-1.5 shrink-0 rotate-45 ${n.unread ? "bg-house-gold-deep" : "bg-transparent"}`} aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[0.9rem] text-world-text">{n.title}</span>
                      {n.body && <span className="block truncate text-[0.82rem] text-world-muted">{n.body}</span>}
                      <span className="mt-0.5 block text-[0.74rem] text-world-muted/80">{n.when}</span>
                    </span>
                  </>
                );
                return (
                  <li key={n.id} className="border-b border-world-text/6 last:border-0">
                    {n.href ? (
                      <Link href={n.href} onClick={() => setOpen(false)} className="flex gap-3 px-4 py-3 hover:bg-world-text/[0.03]">
                        {body}
                      </Link>
                    ) : (
                      <div className="flex gap-3 px-4 py-3">{body}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

export function HelpButton() {
  const { open, setOpen, ref } = usePopover();
  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-label="Help" className={iconButton}>
        <I.HelpIcon className="text-[1.2rem]" />
      </button>
      {open && (
        <div className={`${panel} p-5`}>
          <p className="font-display text-[1.3rem] font-light text-world-text">Help</p>
          <ul className="mt-3 flex flex-col gap-2.5 text-[0.88rem] leading-relaxed text-world-muted">
            <li>Tables sort by their column titles, and search and filters stay in the address, so a view can be bookmarked or shared.</li>
            <li>Tick rows in a table to act on several at once.</li>
            <li>Products, prices and stock you change here are saved at once; the shop shows them straight away.</li>
            <li>Custom orders: each made-to-measure piece, its measures and fitting, and where the atelier is with it.</li>
            <li>Something not working? Write to the developer with the page address and what you clicked.</li>
          </ul>
        </div>
      )}
    </div>
  );
}
