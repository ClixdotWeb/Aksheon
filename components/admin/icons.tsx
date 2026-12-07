// The admin's icons, drawn like the house's own (components/ui/Icons.tsx): a thin stroke, sized by
// font-size through 1em, decorative (callers label the control).
type P = { className?: string };
const base = { width: "1em", height: "1em", fill: "none", stroke: "currentColor", strokeWidth: 1.3, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;
const icon = (paths: React.ReactNode) =>
  function Icon({ className }: P) {
    return (
      <svg viewBox="0 0 20 20" {...base} className={className}>
        {paths}
      </svg>
    );
  };

export const DashboardIcon = icon(<><rect x="2.5" y="2.5" width="6" height="7" rx="1" /><rect x="11.5" y="2.5" width="6" height="4" rx="1" /><rect x="11.5" y="9.5" width="6" height="8" rx="1" /><rect x="2.5" y="12.5" width="6" height="5" rx="1" /></>);
export const OrdersIcon = icon(<><path d="M3 6h14l-1.2 11H4.2z" /><path d="M7 6a3 3 0 0 1 6 0" /><path d="M7.5 11.5l1.8 1.8 3.4-3.6" /></>);
export const PaymentsIcon = icon(<><rect x="2" y="4.5" width="16" height="11" rx="1.5" /><path d="M2 8h16" /><path d="M5 12.5h3" /></>);
export const ReturnsIcon = icon(<><path d="M7 4 3.5 7.5 7 11" /><path d="M3.5 7.5H12a4.5 4.5 0 0 1 0 9H8" /></>);
export const ProductsIcon = icon(<><path d="M7 2.5 3 5v3l2 .8V17h10V8.8L17 8V5l-4-2.5" /><path d="M7 2.5a3 3 0 0 0 6 0" /></>);
export const CategoriesIcon = icon(<><path d="M3 5.5h5l1.5 2H17v9H3z" /><path d="M3 5.5V4h5" /></>);
export const ContentsIcon = icon(<><rect x="3" y="2.5" width="14" height="15" rx="1.2" /><path d="M6 6.5h8M6 9.5h8M6 12.5h5" /></>);
export const InventoryIcon = icon(<><path d="M2.5 6.5 10 3l7.5 3.5L10 10z" /><path d="M2.5 6.5V14L10 17.5 17.5 14V6.5" /><path d="M10 10v7.5" /></>);
export const ShippingIcon = icon(<><path d="M1.5 5h10v8.5h-10z" /><path d="M11.5 8h3.5l3 3v2.5h-6.5" /><circle cx="5" cy="14.5" r="1.6" /><circle cx="14.5" cy="14.5" r="1.6" /></>);
export const CustomersIcon = icon(<><circle cx="7.5" cy="6.5" r="3" /><path d="M2 17c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5" /><path d="M13 3.8a3 3 0 0 1 0 5.4M15.5 12.3c1.3.8 2.2 2.4 2.5 4.7" /></>);
export const MarketingIcon = icon(<><path d="M3 8v4h2.5L12 15.5v-11L5.5 8z" /><path d="M14.5 7.5a3.5 3.5 0 0 1 0 5" /><path d="M6 12l1 4.5h2L8.2 12.6" /></>);
export const SupportIcon = icon(<><path d="M4 10a6 6 0 0 1 12 0v3.5a1.5 1.5 0 0 1-1.5 1.5H13v-5h3" /><path d="M4 10v3.5A1.5 1.5 0 0 0 5.5 15H7v-5H4" /><path d="M13 15v.5a2 2 0 0 1-2 2H9.5" /></>);
export const CouponsIcon = icon(<><path d="M2.5 6.5V4.5h15v2a2 2 0 0 0 0 4v2h-15v-2a2 2 0 0 0 0-4z" transform="translate(0 2)" /><path d="M8 8.5v1M8 11.5v1M8 14.5v.5" /></>);
export const ReviewsIcon = icon(<path d="m10 2.8 2.2 4.6 5 .6-3.7 3.5 1 5L10 14l-4.5 2.5 1-5L2.8 8l5-.6z" />);
export const ReportsIcon = icon(<><path d="M3 17V3" /><path d="M3 17h14" /><path d="M6.5 13.5v-3M10 13.5V7M13.5 13.5V9.5" /></>);
export const EnquiriesIcon = icon(<><rect x="2.5" y="4" width="15" height="12" rx="1.2" /><path d="m3 5 7 6 7-6" /></>);
export const SettingsIcon = icon(<><circle cx="10" cy="10" r="2.6" /><path d="M10 2v2.2M10 15.8V18M2 10h2.2M15.8 10H18M4.3 4.3l1.6 1.6M14.1 14.1l1.6 1.6M4.3 15.7l1.6-1.6M14.1 5.9l1.6-1.6" /></>);
export const SignOutIcon = icon(<><path d="M8 3.5H4v13h4" /><path d="M12 6.5 15.5 10 12 13.5" /><path d="M15.5 10H7.5" /></>);
export const BellIcon = icon(<><path d="M5 13.5V9a5 5 0 0 1 10 0v4.5l1.5 1.5h-13z" /><path d="M8.3 17a1.8 1.8 0 0 0 3.4 0" /></>);
export const HelpIcon = icon(<><circle cx="10" cy="10" r="7.5" /><path d="M7.8 7.8a2.3 2.3 0 1 1 3.2 2.1c-.6.3-1 .8-1 1.5v.4" /><path d="M10 14.3v.2" /></>);
export const ExternalIcon = icon(<><path d="M11 3.5h5.5V9" /><path d="M16.5 3.5 9 11" /><path d="M14 11.5v5H3.5V6h5" /></>);
export const PlusIcon = icon(<path d="M10 4v12M4 10h12" />);
export const MinusIcon = icon(<path d="M4 10h12" />);
export const GridIcon = icon(<><rect x="3" y="3" width="5.5" height="5.5" rx=".8" /><rect x="11.5" y="3" width="5.5" height="5.5" rx=".8" /><rect x="3" y="11.5" width="5.5" height="5.5" rx=".8" /><rect x="11.5" y="11.5" width="5.5" height="5.5" rx=".8" /></>);
export const ListIcon = icon(<path d="M3 5h14M3 10h14M3 15h14" />);
export const SearchIcon = icon(<><circle cx="8.5" cy="8.5" r="5.5" /><path d="m12.7 12.7 4.3 4.3" /></>);
export const FilterIcon = icon(<path d="M3 4.5h14l-5.3 6.3v4.7l-3.4 1.5v-6.2z" />);
export const DownloadIcon = icon(<><path d="M10 3v10M6 9.5l4 4 4-4" /><path d="M3.5 16.5h13" /></>);
export const UploadIcon = icon(<><path d="M10 13.5V3.5M6 7l4-4 4 4" /><path d="M3.5 16.5h13" /></>);
export const PrintIcon = icon(<><path d="M5.5 7.5V3h9v4.5" /><rect x="2.5" y="7.5" width="15" height="6.5" rx="1" /><path d="M5.5 12h9v5h-9z" /></>);
export const TrashIcon = icon(<><path d="M3.5 5.5h13M8 5.5V3.5h4v2" /><path d="M5 5.5l.8 11h8.4l.8-11" /></>);
export const EditIcon = icon(<><path d="M12.5 3.5l4 4-9 9h-4v-4z" /><path d="m10.5 5.5 4 4" /></>);
export const CopyIcon = icon(<><rect x="6.5" y="6.5" width="10" height="10" rx="1" /><path d="M13.5 6.5v-3h-10v10h3" /></>);
export const EyeIcon = icon(<><path d="M1.8 10S4.8 4.5 10 4.5 18.2 10 18.2 10 15.2 15.5 10 15.5 1.8 10 1.8 10z" /><circle cx="10" cy="10" r="2.5" /></>);
export const EyeOffIcon = icon(<><path d="M3 3l14 14" /><path d="M8.2 4.8A7.7 7.7 0 0 1 10 4.5c5.2 0 8.2 5.5 8.2 5.5a14 14 0 0 1-2.3 2.9M12.5 15a7 7 0 0 1-2.5.5C4.8 15.5 1.8 10 1.8 10a14 14 0 0 1 3.4-3.8" /></>);
export const StarIcon = icon(<path d="m10 2.8 2.2 4.6 5 .6-3.7 3.5 1 5L10 14l-4.5 2.5 1-5L2.8 8l5-.6z" />);
export const CheckIcon = icon(<path d="m4 10.5 3.8 3.8L16 6" />);
export const CloseIcon = icon(<path d="M5 5l10 10M15 5 5 15" />);
export const ChevronDownIcon = icon(<path d="m5 7.5 5 5 5-5" />);
export const ChevronLeftIcon = icon(<path d="M12.5 5 7.5 10l5 5" />);
export const ChevronRightIcon = icon(<path d="m7.5 5 5 5-5 5" />);
export const DragIcon = icon(<><circle cx="7.5" cy="5" r=".6" /><circle cx="12.5" cy="5" r=".6" /><circle cx="7.5" cy="10" r=".6" /><circle cx="12.5" cy="10" r=".6" /><circle cx="7.5" cy="15" r=".6" /><circle cx="12.5" cy="15" r=".6" /></>);
export const MoreIcon = icon(<><circle cx="4.5" cy="10" r=".7" /><circle cx="10" cy="10" r=".7" /><circle cx="15.5" cy="10" r=".7" /></>);
export const CalendarIcon = icon(<><rect x="2.5" y="4" width="15" height="13" rx="1.2" /><path d="M2.5 8h15M6.5 2.5v3M13.5 2.5v3" /></>);
export const AlertIcon = icon(<><path d="M10 2.8 18 16.5H2z" /><path d="M10 8v3.8M10 14v.2" /></>);
export const MenuIcon = icon(<path d="M3 6h14M3 10h14M3 14h9" />);
export const SortIcon = icon(<><path d="m6.5 8 3.5-3.5L13.5 8" /><path d="m6.5 12 3.5 3.5 3.5-3.5" /></>);
export const ImageIcon = icon(<><rect x="2.5" y="3.5" width="15" height="13" rx="1.2" /><circle cx="7" cy="8" r="1.5" /><path d="m2.5 14.5 4.5-4 3.5 3 2.5-2 4.5 3.5" /></>);
export const TruckIcon = ShippingIcon;
export const ArrowUpIcon = icon(<path d="M10 16V4M5.5 8.5 10 4l4.5 4.5" />);
export const ArrowDownIcon = icon(<path d="M10 4v12M5.5 11.5 10 16l4.5-4.5" />);
export const ReplyIcon = icon(<><path d="M8 5 3.5 9.5 8 14" /><path d="M3.5 9.5h8a5 5 0 0 1 5 5v1" /></>);
export const LockIcon = icon(<><rect x="4" y="9" width="12" height="8.5" rx="1.2" /><path d="M6.5 9V6.5a3.5 3.5 0 0 1 7 0V9" /></>);
export const CustomIcon = icon(<><circle cx="5.5" cy="5.5" r="2.5" /><circle cx="5.5" cy="14.5" r="2.5" /><path d="M7.6 6.9 17 14M7.6 13.1 17 6" /></>);
export const TapeIcon = icon(<><circle cx="8" cy="10" r="5.5" /><circle cx="8" cy="10" r="1.6" /><path d="M13.5 10h4v4.5h-9.5" /><path d="M15 12.5v2M17 12.5v2" /></>);
