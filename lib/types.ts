// Core entities — CLAUDE.md §9.
import type { ElementId } from "@/themes/types";
import type { Personalisation } from "@/lib/personalise";

export type Media = { src: string; alt: string; width?: number; height?: number };

export type Element = {
  id: ElementId;
  name: string;
  mood: string[];
  heroMedia?: Media;
  story?: string;
};

export type Collection = {
  id: string;
  slug: string;
  element: ElementId;
  name: string;
  tagline: string;
  story?: string; // rich text from CMS
  campaignMedia?: Media[];
  lookbook?: Media[];
  sketches?: Media[];
  paletteOverride?: Record<string, string>;
  featuredProductIds: string[];
};

export type Gender = "women" | "men" | "unisex";

export type ProductVariant = {
  id: string;
  size?: string;
  colour?: string;
  available: boolean;
  /** Virtual try-on: this variant alone (flat-lay, ghost mannequin or plain background), where the house gave one. */
  tryOnImage?: string;
};

/**
 * One photograph on a model stage. focusX / focusY (0–1, default 0.5 / 0.4): the point kept in place
 * when the photograph is cropped to the stage, so face and torso land in the same spot in every view.
 */
export type StagePhoto = { src: string; alt?: string; focusX?: number; focusY?: number };

/** A model by size: one size's poses in a line (SizeLineup), as cutouts on the page. */
export type ModelStageData = {
  /** Size → its views, in order (front, side, back). A size without any falls back to defaultSize's. */
  sizes: Record<string, StagePhoto[]>;
  defaultSize: string;
  /** The cutouts' shared canvas, width / height (e.g. "616 / 1200"): every model the same height, feet on one line. */
  modelAspect?: string;
};

export type Product = {
  id: string;
  slug: string;
  name: string;
  collection?: string; // collection slug
  element: ElementId;
  category: string;
  gender: Gender;
  /** Price in paise-free whole rupees (INR). null: not yet set, so the piece cannot be ordered. */
  price: number | null;
  description: string;
  variants: ProductVariant[];
  fabric?: string;
  technique?: string;
  care?: string;
  madeToOrder: boolean;
  leadTimeDays?: number;
  /** Said in place of "Ready to ship" or "Made to order", where neither is known yet. */
  availability?: string;
  /** Words a search may use that appear nowhere else on the piece. */
  tags?: string[];
  /** A line under the name, saying what the piece is made of (e.g. "Wide-leg pants & V-neck kimono top"). */
  subtitle?: string;
  /** The page's title for search engines and sharing, where it differs from the name. */
  seoTitle?: string;
  /** What sets the piece apart, each a short title and a sentence. */
  highlights?: { title: string; body: string }[];
  /** How the house would wear it. */
  stylingTip?: string;
  /**
   * A made-to-order piece wanted sooner than its usual time. open: whether the atelier is taking such
   * requests now (the house switches it off when it is full); soonestDays: the earliest it could dispatch.
   * The atelier confirms each request before anything is charged.
   */
  earlyOrder?: { open: boolean; soonestDays: number };
  /** sizes: a photograph per size (size → path); choosing a size then shows its photograph. */
  images: { front?: Media; back?: Media; details?: Media[]; sizes?: Record<string, string> };
  /** Photographs of the piece worn in each size, several views each, on one fixed stage. Its page then follows the size. */
  modelStage?: ModelStageData;
  sketch?: Media;
  completeTheLookIds: string[];
  customizable: boolean;
  /** What a client may choose beyond the size, and what made to measure adds (lib/personalise). */
  personalise?: Personalisation;
  /** The size finder: the body measurements each size fits, and whether it is offered (lib/size-chart). */
  sizeChart?: import("@/lib/size-engine").SizeChart;
  /** Virtual try-on: offered on this piece unless switched off. */
  tryOn?: { enabled: boolean };
};

export type Look = { id: string; name: string; productIds: string[]; campaignImage?: Media };

export type ProfessionalType = "stylist" | "makeup_artist";
export type EventType =
  | "wedding"
  | "engagement"
  | "cocktail"
  | "party"
  | "photoshoot"
  | "personal_wardrobe";
export type ServiceLocation = "home" | "venue" | "hotel" | "studio";

export type Review = { author: string; rating: number; body: string; date: string };

export type Professional = {
  id: string;
  slug: string;
  type: ProfessionalType;
  name: string;
  photo?: Media;
  /** Where the photograph sits in its frame (CSS object-position), for a photo whose face is not near the default; e.g. "50% 0%" for a tall full-length one. */
  photoFocus?: string;
  intro: string;
  specialisations: string[];
  experienceYears: number;
  /** Said in place of "N years" where it is more exact (e.g. "2 years 9 months"). */
  experience?: string;
  portfolio: Media[];
  cities: string[];
  serviceLocations: ServiceLocation[];
  /** null = quotation-based pricing. */
  startingFee: number | null;
  rating?: number;
  reviews: Review[];
  /** Where they are from and work from, e.g. "Bhubaneswar, Odisha". */
  basedIn?: string;
  languages?: string[];
  /** Notable work, a line each (e.g. "4 years in the Bollywood film industry"). */
  highlights?: string[];
};

export type CityTier = 1 | 2 | 3;

export type PricingRule = {
  professionalType: ProfessionalType;
  city: string;
  cityTier: CityTier;
  eventType: EventType;
  baseFee: number;
  multiplier: number;
  travelFee: number;
  eventSurcharge: number;
};

export type BookingType = "online_consultation" | "personal_stylist" | "makeup";
export type BookingMode = "video" | "phone" | "in_person";
export type PaymentStatus = "unpaid" | "deposit_paid" | "paid" | "refunded";
export type BookingStatus = "requested" | "quoted" | "confirmed" | "completed" | "cancelled";

export type Booking = {
  id: string;
  type: BookingType;
  customerId: string;
  professionalId?: string;
  eventType?: EventType;
  slot: string; // ISO datetime, stored in UTC; displayed in IST by default
  mode: BookingMode;
  location?: { city: string; kind: ServiceLocation; address?: string };
  brief?: string;
  budget?: { min: number; max: number };
  attachments: string[];
  quote?: number;
  paymentStatus: PaymentStatus;
  status: BookingStatus;
  followUpOf?: string;
};

export type CuratedEdit = {
  id: string;
  bookingId: string;
  stylistId: string;
  notes: string;
  productIds: string[];
};

export const BESPOKE_STAGES = [
  "Design approved",
  "Fabric sourced",
  "Embroidery",
  "Stitching",
  "Quality check",
  "Dispatched",
] as const;
export type BespokeStage = (typeof BESPOKE_STAGES)[number];

export type BespokeRequest = {
  id: string;
  baseProductId?: string;
  selections: Record<string, string>;
  measurementProfileId?: string;
  references: Media[];
  quote?: number;
  stages: { stage: BespokeStage; completedAt?: string; photos?: Media[] }[];
};

export const ORDER_STAGES = [
  "Placed",
  "Confirmed",
  "In Atelier",
  "Quality Check",
  "Shipped",
  "Out for Delivery",
  "Delivered",
] as const;
export type OrderStage = (typeof ORDER_STAGES)[number];

export type Order = {
  id: string;
  items: { productId: string; variantId: string; quantity: number; price: number }[];
  payment: { provider: "razorpay" | "stripe"; status: PaymentStatus };
  shipping: { address: string; pincode: string };
  timeline: { stage: OrderStage; at: string }[];
  trackingUrl?: string;
};
