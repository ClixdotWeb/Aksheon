// The admin's fixed lists: its sections (and who may open them), and every status with its label and
// tone. Shared by server and client; nothing here touches the database.

export const SECTIONS = [
  { id: "dashboard", label: "Dashboard", href: "/admin" },
  { id: "orders", label: "Orders", href: "/admin/orders" },
  { id: "custom", label: "Customization", href: "/admin/custom" },
  { id: "payments", label: "Payments", href: "/admin/payments" },
  { id: "returns", label: "Returns", href: "/admin/returns" },
  { id: "products", label: "Products", href: "/admin/products" },
  { id: "categories", label: "Categories", href: "/admin/categories" },
  { id: "contents", label: "Contents", href: "/admin/contents" },
  { id: "inventory", label: "Inventory", href: "/admin/inventory" },
  { id: "shipping", label: "Shipping", href: "/admin/shipping" },
  { id: "customers", label: "Customers", href: "/admin/customers" },
  { id: "marketing", label: "Marketing", href: "/admin/marketing" },
  { id: "reports", label: "Reports", href: "/admin/reports" },
  { id: "enquiries", label: "Enquiries", href: "/admin/enquiries" },
  { id: "settings", label: "Settings", href: "/admin/settings" },
] as const;
export type SectionId = (typeof SECTIONS)[number]["id"];
export const SECTION_IDS = SECTIONS.map((s) => s.id) as SectionId[];

export const ROLES = ["OWNER", "MANAGER", "STAFF"] as const;
export type Role = (typeof ROLES)[number];
export const ROLE_LABEL: Record<Role, string> = { OWNER: "Owner", MANAGER: "Manager", STAFF: "Staff" };

/** What each role opens when no sections are chosen for the person. The Owner opens everything. */
export const ROLE_SECTIONS: Record<Role, SectionId[]> = {
  OWNER: SECTION_IDS,
  MANAGER: SECTION_IDS.filter((s) => s !== "settings"),
  STAFF: ["dashboard", "orders", "custom", "returns", "inventory", "shipping", "enquiries"],
};

/** A badge's colour: quiet, gold, green, red or ink. */
export type Tone = "neutral" | "gold" | "good" | "bad" | "ink";
type Statuses = Record<string, { label: string; tone: Tone }>;

export const ORDER_STATUS = {
  PENDING: { label: "Pending", tone: "neutral" },
  PAID: { label: "Paid", tone: "gold" },
  PROCESSING: { label: "Processing", tone: "gold" },
  SHIPPED: { label: "Shipped", tone: "ink" },
  DELIVERED: { label: "Delivered", tone: "good" },
  CANCELLED: { label: "Cancelled", tone: "bad" },
  REFUNDED: { label: "Refunded", tone: "bad" },
} satisfies Statuses;
export type OrderStatus = keyof typeof ORDER_STATUS;

export const PAYMENT_STATUS = {
  PENDING: { label: "Awaiting payment", tone: "neutral" },
  PAID: { label: "Paid", tone: "good" },
  FAILED: { label: "Failed", tone: "bad" },
  REFUNDED: { label: "Refunded", tone: "bad" },
  PARTIALLY_REFUNDED: { label: "Part refunded", tone: "gold" },
} satisfies Statuses;

export const FULFILMENT_STATUS = {
  UNFULFILLED: { label: "To ship", tone: "gold" },
  PACKED: { label: "Packed", tone: "gold" },
  SHIPPED: { label: "Shipped", tone: "ink" },
  DELIVERED: { label: "Delivered", tone: "good" },
  RETURNED: { label: "Returned", tone: "bad" },
} satisfies Statuses;

export const PAYMENT_METHOD = { RAZORPAY: "Razorpay", STRIPE: "Stripe", UPI: "UPI", COD: "Cash on delivery" } as const;

export const TXN_STATUS = {
  SUCCESS: { label: "Success", tone: "good" },
  PENDING: { label: "Pending", tone: "neutral" },
  FAILED: { label: "Failed", tone: "bad" },
  REFUNDED: { label: "Refunded", tone: "gold" },
} satisfies Statuses;

export const RETURN_STATUS = {
  REQUESTED: { label: "Requested", tone: "gold" },
  APPROVED: { label: "Approved", tone: "ink" },
  REJECTED: { label: "Rejected", tone: "bad" },
  PICKED_UP: { label: "Picked up", tone: "ink" },
  RECEIVED: { label: "Received", tone: "ink" },
  REFUNDED: { label: "Refunded", tone: "good" },
  EXCHANGED: { label: "Exchanged", tone: "good" },
} satisfies Statuses;
export type ReturnStatus = keyof typeof RETURN_STATUS;

export const PRODUCT_STATUS = {
  ACTIVE: { label: "Active", tone: "good" },
  DRAFT: { label: "Draft", tone: "neutral" },
  ARCHIVED: { label: "Archived", tone: "bad" },
} satisfies Statuses;

/** Made to measure: the atelier's stages for each piece, in order (CLAUDE.md §4.5). */
/** The atelier's board, left to right. */
export const CUSTOM_STAGES = {
  RECEIVED: { label: "Received", tone: "gold" },
  DESIGN_REVIEW: { label: "Design review", tone: "ink" },
  CUTTING: { label: "Cutting", tone: "ink" },
  STITCHING: { label: "Stitching", tone: "ink" },
  QC: { label: "QC", tone: "ink" },
  SHIPPED: { label: "Shipped", tone: "good" },
} satisfies Statuses;

/** The kinds of option in the Customization library, in the order a client meets them. */
export const OPTION_TYPES = {
  FABRIC: { label: "Fabric", plural: "Fabrics" },
  COLOR: { label: "Colour", plural: "Colours" },
  PRINT: { label: "Print", plural: "Prints" },
  FIT: { label: "Fit", plural: "Fits" },
  NECKLINE: { label: "Neckline", plural: "Necklines" },
  SLEEVE: { label: "Sleeve", plural: "Sleeves" },
  EMBROIDERY: { label: "Embroidery", plural: "Embroidery" },
  MONOGRAM: { label: "Monogram", plural: "Monograms" },
  ADDON: { label: "Add-on", plural: "Add-ons" },
} as const;
export type OptionType = keyof typeof OPTION_TYPES;

export const MATERIAL_KINDS = { FABRIC: "Fabric", BUTTON: "Buttons", THREAD: "Thread", TRIM: "Trims", OTHER: "Other" } as const;
export const ALTERATION_STATUS = {
  OPEN: { label: "To do", tone: "gold" },
  IN_WORK: { label: "In work", tone: "ink" },
  DONE: { label: "Done", tone: "good" },
} satisfies Statuses;
/** What a quality check looks at before a piece may ship. */
export const QC_CHECKS = { stitching: "Stitching", measurements: "Measurements", colour: "Colour match", finishing: "Finishing" } as const;
export type CustomStage = keyof typeof CUSTOM_STAGES;
/** Custom pieces the atelier has yet to begin (paid or cash on delivery, not cancelled). */
export const CUSTOM_WAITING = { stage: "RECEIVED", order: { status: { notIn: ["CANCELLED", "REFUNDED"] } } };

export const EARLY_STATUS = {
  REQUESTED: { label: "To answer", tone: "gold" },
  ACCEPTED: { label: "Accepted", tone: "good" },
  DECLINED: { label: "Declined", tone: "neutral" },
} satisfies Statuses;

/** What an enquiry is about: the contact form's choices. */
export const ENQUIRY_ABOUT = { "custom-fit": "Custom fit", styling: "Styling", makeup: "Makeup", piece: "A piece", order: "An order", other: "Something else" } as const;

export const ENQUIRY_STATUS = {
  NEW: { label: "New", tone: "gold" },
  READ: { label: "Read", tone: "neutral" },
  REPLIED: { label: "Replied", tone: "good" },
  CLOSED: { label: "Closed", tone: "ink" },
} satisfies Statuses;

export const CUSTOMER_STATUS = {
  ACTIVE: { label: "Active", tone: "good" },
  BLOCKED: { label: "Blocked", tone: "bad" },
} satisfies Statuses;

export const CONTENT_STATUS = {
  DRAFT: { label: "Draft", tone: "neutral" },
  PUBLISHED: { label: "Published", tone: "good" },
  SCHEDULED: { label: "Scheduled", tone: "gold" },
} satisfies Statuses;

export const CONTENT_KINDS = {
  BANNER: "Homepage banners",
  SECTION: "Featured sections",
  ANNOUNCEMENT: "Announcement bar",
  PAGE: "Pages",
  POST: "Journal posts",
  FOOTER_LINK: "Footer links",
  LOOKBOOK: "Lookbook",
} as const;
export type ContentKind = keyof typeof CONTENT_KINDS;

export const STOCK_REASON = { RESTOCK: "Restock", DAMAGE: "Damage", RETURN: "Return", MANUAL: "Manual", SALE: "Sale" } as const;

export const ELEMENTS = { couture: "The Couture", fit: "The Fit", earth: "The Earth", art: "The Art", future: "The Future" } as const;

export const COURIERS = ["Shiprocket", "Delhivery", "Blue Dart", "DTDC", "India Post", "DHL Express"] as const;

/** Orders paid but not yet on their way. */
export const TO_SHIP = { fulfilmentStatus: { in: ["UNFULFILLED", "PACKED"] }, status: { notIn: ["CANCELLED", "REFUNDED"] }, AND: [{ OR: [{ paymentStatus: "PAID" }, { paymentMethod: "COD", paymentStatus: "PENDING" }] }] };
