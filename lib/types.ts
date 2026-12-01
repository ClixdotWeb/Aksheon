// Core entities — CLAUDE.md §9.
import type { ElementId } from "@/themes/types";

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

export type ProductVariant = { id: string; size?: string; colour?: string; available: boolean };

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
  /** sizes: a photograph per size (size → path); choosing a size then shows its photograph. */
  images: { front?: Media; back?: Media; details?: Media[]; sizes?: Record<string, string> };
  /** Photographs of the piece worn in each size: side, front, back. Its page then follows the size. */
  imagesBySize?: Record<string, string[]>;
  /** The size such a piece opens on. */
  defaultSize?: string;
  sketch?: Media;
  completeTheLookIds: string[];
  customizable: boolean;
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
  intro: string;
  specialisations: string[];
  experienceYears: number;
  portfolio: Media[];
  cities: string[];
  serviceLocations: ServiceLocation[];
  /** null = quotation-based pricing. */
  startingFee: number | null;
  rating?: number;
  reviews: Review[];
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
