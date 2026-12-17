import { test } from "node:test";
import assert from "node:assert/strict";
import { BOOKING_DAYS, consultationSlots, icsFor, IST_HOURS, writeSlot } from "./consultation";

// Run with: npm test

test("slots start tomorrow in India, skip Sundays, and keep the house's hours", () => {
  // Monday 15 December 2026, 11 pm in India (17:30 UTC): "tomorrow" is Tuesday the 16th.
  const slots = consultationSlots(new Date("2026-12-15T17:30:00Z"));
  assert.equal(writeSlot(slots[0], "Asia/Kolkata").key, "2026-12-16");
  assert.equal(writeSlot(slots[0], "Asia/Kolkata").time, "11:00 am");
  const days = new Set(slots.map((s) => writeSlot(s, "Asia/Kolkata").key));
  assert.equal(days.size, BOOKING_DAYS - 2); // two Sundays in the fortnight
  assert.ok(![...days].includes("2026-12-20"), "no Sunday");
  assert.equal(slots.length, days.size * IST_HOURS.length);
  for (const s of slots) assert.ok(IST_HOURS.includes(Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "numeric", hour12: false }).format(new Date(s)))));
});

test("a slot is written in the visitor's own time zone", () => {
  const at = "2026-12-16T10:30:00.000Z"; // 4 pm in India
  assert.equal(writeSlot(at, "Asia/Kolkata").time, "4:00 pm");
  assert.equal(writeSlot(at, "Europe/London").time, "10:30 am");
  assert.equal(writeSlot(at, "America/New_York").key, "2026-12-16");
});

test("the calendar invitation holds the time, the call and the page", () => {
  const ics = icsFor({ code: "abc123", mode: "VIDEO", startsAt: new Date("2026-12-16T10:30:00Z"), minutes: 45, meetingUrl: "https://meet.example/x" }, "https://aksheon.in/the-style/consultation/abc123");
  assert.match(ics, /DTSTART:20261216T103000Z/);
  assert.match(ics, /DTEND:20261216T111500Z/);
  assert.match(ics, /Join the video call: https:\/\/meet.example\/x/);
  assert.match(ics, /UID:consultation-abc123@aksheon/);
  assert.ok(ics.includes("\r\n"), "lines end in CRLF");
});
