// Main navigation — short labels; Styling is one page for styling and makeup.

/** `also`: other sections of the site that belong under this item. */
export type NavItem = { label: string; href: string; also?: string[] };

export const NAV_MAIN: NavItem[] = [
  { label: "Collections", href: "/elements" },
  { label: "Shop", href: "/shop", also: ["/product"] },
  { label: "Custom Fit", href: "/bespoke" },
  { label: "Styling", href: "/the-style", also: ["/beauty"] },
];

/** Whether the page at `path` sits under this item. */
export function isActive(item: NavItem, path: string | null): boolean {
  if (!path) return false;
  return [item.href, ...(item.also ?? [])].some((base) => path === base || path.startsWith(`${base}/`));
}

export const NAV_SECONDARY: NavItem[] = [
  { label: "The Founder", href: "/maison" },
  { label: "Journal", href: "/journal" },
  { label: "Ateliers", href: "/stores" },
  { label: "Contact", href: "/contact" },
];

export const ROMAN = ["I", "II", "III", "IV", "V"] as const;
