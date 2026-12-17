// Thin stroke icons, sized by font-size via 1em. Decorative: callers label the control.
type P = { className?: string };
const base = {
  width: "1em",
  height: "1em",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.2,
  "aria-hidden": true,
} as const;

export const SearchIcon = ({ className }: P) => (
  <svg viewBox="0 0 18 18" {...base} className={className}>
    <circle cx="8" cy="8" r="6" />
    <path d="M12.5 12.5 17 17" />
  </svg>
);
export const UserIcon = ({ className }: P) => (
  <svg viewBox="0 0 16 18" {...base} className={className}>
    <circle cx="8" cy="5" r="4" />
    <path d="M1 17c1-4 4-6 7-6s6 2 7 6" />
  </svg>
);
export const BagIcon = ({ className }: P) => (
  <svg viewBox="0 0 16 18" {...base} className={className}>
    <path d="M1 5h14l-1 12H2z" />
    <path d="M5 5a3 3 0 0 1 6 0" />
  </svg>
);
export const HeartIcon = ({ className }: P) => (
  <svg viewBox="0 0 18 16" {...base} className={className}>
    <path d="M9 15S1 10 1 5a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 5-8 10-8 10z" />
  </svg>
);
export const MenuIcon = ({ className }: P) => (
  <svg viewBox="0 0 22 12" {...base} className={className}>
    <path d="M0 1h22M0 11h15" />
  </svg>
);
export const CloseIcon = ({ className }: P) => (
  <svg viewBox="0 0 18 18" {...base} className={className}>
    <path d="m2 2 14 14M16 2 2 16" />
  </svg>
);
export const ChevronIcon = ({ className }: P) => (
  <svg viewBox="0 0 10 6" {...base} className={className}>
    <path d="m1 1 4 4 4-4" />
  </svg>
);
export const ArrowIcon = ({ className }: P) => (
  <svg viewBox="0 0 20 10" {...base} className={className}>
    <path d="M0 5h19M15 1l4 4-4 4" />
  </svg>
);
export const ChatIcon = ({ className }: P) => (
  <svg viewBox="0 0 18 18" {...base} className={className}>
    <path d="m2 16 1.2-3.6A7 7 0 1 1 6 15z" />
  </svg>
);
export const InstagramIcon = ({ className }: P) => (
  <svg viewBox="0 0 20 20" {...base} className={className}>
    <rect x="1.5" y="1.5" width="17" height="17" rx="5" />
    <circle cx="10" cy="10" r="4" />
    <circle cx="15" cy="5" r="0.6" fill="currentColor" stroke="none" />
  </svg>
);
export const LinkedInIcon = ({ className }: P) => (
  <svg viewBox="0 0 20 20" {...base} className={className}>
    <rect x="1.5" y="1.5" width="17" height="17" rx="3" />
    <path d="M6 8.5V14.5M6 5.6v.1M9.5 14.5V8.5M9.5 11.2c0-1.6 1-2.7 2.4-2.7s2.1 1 2.1 2.6v3.4" />
  </svg>
);
export const MailIcon = ({ className }: P) => (
  <svg viewBox="0 0 20 16" {...base} className={className}>
    <rect x="1" y="1" width="18" height="14" rx="1" />
    <path d="m1.5 1.8 8.5 7 8.5-7" />
  </svg>
);
