// Main navigation — short labels; Styling opens a small menu holding Beauty.

export type NavItem = { label: string; href: string; children?: NavItem[] };

export const NAV_MAIN: NavItem[] = [
  { label: "Collections", href: "/elements" },
  { label: "Shop", href: "/shop" },
  { label: "Custom Fit", href: "/bespoke" },
  {
    label: "Styling",
    href: "/the-style",
    children: [
      { label: "Personal styling", href: "/the-style" },
      { label: "Beauty", href: "/beauty" },
    ],
  },
];

export const NAV_SECONDARY: NavItem[] = [
  { label: "Journal", href: "/journal" },
  { label: "Ateliers", href: "/stores" },
  { label: "Contact", href: "/contact" },
];

export const ROMAN = ["I", "II", "III", "IV", "V"] as const;
