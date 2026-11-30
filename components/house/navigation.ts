// Main navigation — short labels; Styling is one page for styling and makeup.

export type NavItem = { label: string; href: string };

export const NAV_MAIN: NavItem[] = [
  { label: "Collections", href: "/elements" },
  { label: "Shop", href: "/shop" },
  { label: "Custom Fit", href: "/bespoke" },
  { label: "Styling", href: "/the-style" },
];

export const NAV_SECONDARY: NavItem[] = [
  { label: "Journal", href: "/journal" },
  { label: "Ateliers", href: "/stores" },
  { label: "Contact", href: "/contact" },
];

export const ROMAN = ["I", "II", "III", "IV", "V"] as const;
