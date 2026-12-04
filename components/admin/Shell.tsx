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
          className={`fixed inset-y-0 left-0 z-50 flex w-[17rem] flex-col print:hidden bg-house-black text-house-champagne transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] md:sticky md:top-0 md:h-svh md:w-[4.75rem] md:translate-x-0 lg:w-64 ${open ? "translate-x-0" : "-translate-x-full"}`}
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
      <div className="flex h-[4.75rem] shrink-0 items-center justify-between px-5 md:justify-center md:px-0 lg:justify-start lg:px-6">
        <Link href="/admin" aria-label="Akshéon admin, dashboard" className="flex flex-col items-start leading-none">
          {/* The wordmark on tablets would not fit the rail: its "A" alone */}
          <span aria-hidden className="block h-7 w-[8.5rem] md:hidden lg:block" style={MARK("/assets/logo/logo-wordmark.png")} />
          <span aria-hidden className="hidden font-display text-[1.9rem] font-light leading-none text-house-gold md:block lg:hidden">
            A
          </span>
          <span className="label-caps mt-1.5 text-[0.48rem] tracking-[0.36em] text-house-gold/80 md:hidden lg:block">The House · Admin</span>
        </Link>
        <button type="button" onClick={onClose} aria-label="Close menu" className="flex size-10 items-center justify-center rounded-full text-house-champagne/80 hover:text-house-champagne md:hidden">
          <I.CloseIcon className="text-[1.1rem]" />
        </button>
      </div>

      <nav aria-label="Sections" className="min-h-0 flex-1 overflow-y-auto px-3 pb-4 [scrollbar-width:thin] md:px-2.5 lg:px-3">
        <ul className="flex flex-col gap-0.5">
          {items.map((item) => {
            const Icon = ICONS[item.id];
            const on = isOn(item.href);
            return (
              <li key={item.id}>
                <Link
                  href={item.href}
                  aria-current={on ? "page" : undefined}
                  title={item.label}
                  className={`group relative flex min-h-11 items-center gap-3.5 rounded-xl px-3.5 text-[0.92rem] transition-colors duration-300 md:justify-center md:px-0 lg:justify-start lg:px-3.5 ${
                    on ? "bg-house-champagne/10 text-house-gold-light" : "text-house-champagne/72 hover:bg-house-champagne/5 hover:text-house-champagne"
                  }`}
                >
                  {on && <span aria-hidden className="absolute left-0 top-1/2 h-5 w-[2px] -translate-y-1/2 rounded-full bg-house-gold" />}
                  <Icon className="shrink-0 text-[1.15rem]" />
                  <span className="md:sr-only lg:not-sr-only">{item.label}</span>
                  {item.badge ? (
                    <span className="ml-auto inline-flex min-w-5 items-center justify-center rounded-full bg-house-gold px-1.5 text-[0.68rem] font-medium leading-5 text-house-black md:absolute md:right-1.5 md:top-1 md:ml-0 md:min-w-4 md:px-1 md:text-[0.6rem] md:leading-4 lg:static lg:ml-auto lg:min-w-5 lg:px-1.5 lg:text-[0.68rem] lg:leading-5">
                      {item.badge > 99 ? "99+" : item.badge}
                      <span className="sr-only"> waiting</span>
                    </span>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="shrink-0 border-t border-house-champagne/10 p-3 md:p-2.5 lg:p-3">
        <Link href="/admin/account" className="mb-2 block rounded-xl px-3.5 py-1.5 hover:bg-house-champagne/5 md:hidden lg:block" title="Your account">
          <p className="truncate text-[0.88rem] text-house-champagne">{admin.name}</p>
          <p className="label-caps text-[0.52rem] text-house-champagne/55">{admin.role}</p>
        </Link>
        <button
          type="button"
          onClick={() => setAsking(true)}
          disabled={leaving}
          title="Sign out"
          className="flex min-h-11 w-full items-center gap-3.5 rounded-xl px-3.5 text-[0.92rem] text-house-champagne/72 transition-colors hover:bg-house-champagne/5 hover:text-house-champagne md:justify-center md:px-0 lg:justify-start lg:px-3.5"
        >
          <I.SignOutIcon className="shrink-0 text-[1.15rem]" />
          <span className="md:sr-only lg:not-sr-only">{leaving ? "Signing out" : "Sign out"}</span>
        </button>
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
    <button type="button" onClick={() => setOpen(true)} aria-label="Open menu" className="-ml-2 flex size-10 shrink-0 items-center justify-center rounded-full text-world-text hover:bg-world-text/6 md:hidden">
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

const iconButton = "relative flex size-10 items-center justify-center rounded-full text-world-text transition-colors hover:bg-world-text/6";
const panel = "absolute right-0 top-12 z-40 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-world-text/10 bg-world-bg shadow-[0_24px_60px_-28px_rgba(0,0,0,0.45)]";

export function NotificationsBell({ notes, unread, markAllRead }: { notes: Note[]; unread: number; markAllRead: () => Promise<void> }) {
  const { open, setOpen, ref } = usePopover();
  const [pending, start] = useTransition();
  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"} className={iconButton}>
        <I.BellIcon className="text-[1.2rem]" />
        {unread > 0 && <span className="absolute right-1 top-1 flex min-w-4 items-center justify-center rounded-full bg-house-oxblood px-1 text-[0.6rem] leading-4 text-house-ivory">{unread > 9 ? "9+" : unread}</span>}
      </button>
      {open && (
        <div className={panel}>
          <div className="flex items-center justify-between border-b border-world-text/8 px-4 py-3">
            <p className="label-caps text-[0.6rem] text-world-text">Notifications</p>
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
