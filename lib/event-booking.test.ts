import { test } from "node:test";
import assert from "node:assert/strict";
import { doesMakeup, doesStyling, isBookableDate, istDate } from "./event-booking";
import { professionals } from "./seed/professionals";

// 15 December 2026, 8 pm in India (14:30 UTC)
const now = new Date("2026-12-15T14:30:00Z");

test("dates are counted in India", () => {
  assert.equal(istDate(0, now), "2026-12-15");
  // Just after midnight in India is still the 15th in UTC
  assert.equal(istDate(0, new Date("2026-12-15T19:00:00Z")), "2026-12-16");
});

test("an event can be booked from three days ahead, within the year", () => {
  assert.equal(isBookableDate("2026-12-17", now), false);
  assert.equal(isBookableDate("2026-12-18", now), true);
  assert.equal(isBookableDate("2027-12-15", now), true);
  assert.equal(isBookableDate("2027-12-16", now), false);
});

test("only real dates are accepted", () => {
  assert.equal(isBookableDate("2027-02-31", now), false);
  assert.equal(isBookableDate("2027-2-3", now), false);
  assert.equal(isBookableDate("", now), false);
});

test("stylists and makeup artists are told apart by their work", () => {
  const by = (slug: string) => professionals.find((p) => p.slug === slug)!;
  assert.equal(doesStyling(by("mansi-kushwah")), true);
  assert.equal(doesMakeup(by("mansi-kushwah")), false);
  assert.equal(doesMakeup(by("shravan-vishwakarma")), true);
  assert.equal(doesStyling(by("shravan-vishwakarma")), false);
  // Makeup and hairstyling: an artist, not a stylist
  assert.equal(doesStyling(by("pranati-jena")), false);
  assert.equal(doesMakeup(by("pranati-jena")), true);
});
