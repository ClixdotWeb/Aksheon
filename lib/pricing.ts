// Location-based pricing for stylist & makeup bookings — CLAUDE.md §6.2.
// SERVER-SIDE ONLY: never trust a client-calculated price (§11.6).
// Rules will live in Postgres, editable by admin; this is the calculation.
import type { PricingRule } from "@/lib/types";

export function quoteFromRule(rule: PricingRule): number {
  return Math.round(rule.baseFee * rule.multiplier + rule.travelFee + rule.eventSurcharge);
}
