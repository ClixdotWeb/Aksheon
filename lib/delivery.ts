// Delivery: where a pincode is, what reaching it costs (from the zones in Admin → Shipping), and when a
// piece arrives (its time in the atelier, then the journey). Pure: the server runs it to price an
// order, the checkout to show the choices.

export type Zone = { id: string; name: string; type: string; regions: string; rateType: string; rate: number; freeAbove: number | null; minDays: number; maxDays: number; codEnabled: boolean };
export type DeliveryLine = { unit: number; qty: number; madeToOrder: boolean; leadTimeDays?: number | null; custom: boolean; extraDays?: number | null };
export type DeliveryOption = { id: "STANDARD" | "PRIORITY"; name: string; fee: number; from: string; to: string; note: string };
export type DeliveryQuote = { zone: string; state: string | null; cod: boolean; atelierDays: number; options: DeliveryOption[] };

/** Priority delivery: what it adds, and how many days sooner it arrives (ready-to-ship pieces only). */
export const PRIORITY = { fee: 750, faster: 2 };

/** The state a pincode belongs to, from its first digits (India Post's circles). */
const STATES: [string, string][] = [
  ["11", "Delhi"], ["12", "Haryana"], ["13", "Haryana"], ["14", "Punjab"], ["15", "Punjab"], ["160", "Chandigarh"], ["16", "Punjab"],
  ["17", "Himachal Pradesh"], ["18", "Jammu & Kashmir"], ["19", "Jammu & Kashmir"], ["244", "Uttarakhand"], ["246", "Uttarakhand"], ["247", "Uttarakhand"], ["248", "Uttarakhand"], ["249", "Uttarakhand"], ["262", "Uttarakhand"], ["263", "Uttarakhand"],
  ["20", "Uttar Pradesh"], ["21", "Uttar Pradesh"], ["22", "Uttar Pradesh"], ["23", "Uttar Pradesh"], ["24", "Uttar Pradesh"], ["25", "Uttar Pradesh"], ["26", "Uttar Pradesh"], ["27", "Uttar Pradesh"], ["28", "Uttar Pradesh"],
  ["30", "Rajasthan"], ["31", "Rajasthan"], ["32", "Rajasthan"], ["33", "Rajasthan"], ["34", "Rajasthan"], ["36", "Gujarat"], ["37", "Gujarat"], ["38", "Gujarat"], ["39", "Gujarat"],
  ["403", "Goa"], ["40", "Maharashtra"], ["41", "Maharashtra"], ["42", "Maharashtra"], ["43", "Maharashtra"], ["44", "Maharashtra"], ["45", "Madhya Pradesh"], ["46", "Madhya Pradesh"], ["47", "Madhya Pradesh"], ["48", "Madhya Pradesh"], ["49", "Chhattisgarh"],
  ["50", "Telangana"], ["51", "Andhra Pradesh"], ["52", "Andhra Pradesh"], ["53", "Andhra Pradesh"], ["56", "Karnataka"], ["57", "Karnataka"], ["58", "Karnataka"], ["59", "Karnataka"],
  ["605", "Puducherry"], ["60", "Tamil Nadu"], ["61", "Tamil Nadu"], ["62", "Tamil Nadu"], ["63", "Tamil Nadu"], ["64", "Tamil Nadu"], ["682", "Kerala"], ["67", "Kerala"], ["68", "Kerala"], ["69", "Kerala"],
  ["737", "Sikkim"], ["744", "Andaman & Nicobar"], ["70", "West Bengal"], ["71", "West Bengal"], ["72", "West Bengal"], ["73", "West Bengal"], ["74", "West Bengal"], ["75", "Odisha"], ["76", "Odisha"], ["77", "Odisha"],
  ["78", "Assam"], ["790", "Arunachal Pradesh"], ["791", "Arunachal Pradesh"], ["792", "Arunachal Pradesh"], ["793", "Meghalaya"], ["794", "Meghalaya"], ["795", "Manipur"], ["796", "Mizoram"], ["797", "Nagaland"], ["798", "Nagaland"], ["799", "Tripura"],
  ["82", "Jharkhand"], ["83", "Jharkhand"], ["80", "Bihar"], ["81", "Bihar"], ["84", "Bihar"], ["85", "Bihar"],
];
export function stateOf(pincode: string): string | null {
  if (!/^[1-9]\d{5}$/.test(pincode)) return null;
  return STATES.filter(([p]) => pincode.startsWith(p)).sort((a, b) => b[0].length - a[0].length)[0]?.[1] ?? null;
}

/** The zone a pincode falls in: a pincode zone first (the most specific), then its state, then India. */
export function zoneFor(pincode: string, zones: Zone[]): Zone | null {
  const live = zones;
  const list = (z: Zone) => z.regions.split(",").map((x) => x.trim()).filter(Boolean);
  const byPin = live.find((z) => z.type === "PINCODE" && list(z).some((r) => (r.endsWith("*") ? pincode.startsWith(r.slice(0, -1)) : r === pincode)));
  if (byPin) return byPin;
  const state = stateOf(pincode);
  const byState = state ? live.find((z) => z.type === "STATE" && list(z).some((r) => r.toLowerCase() === state.toLowerCase())) : undefined;
  return byState ?? live.find((z) => z.type === "COUNTRY" && list(z).includes("IN")) ?? null;
}

const fee = (z: Zone, subtotal: number) => (z.rateType === "FREE_ABOVE" ? (z.freeAbove !== null && subtotal >= z.freeAbove ? 0 : z.rate) : z.rate);

/** Adds working days (Sundays skipped: the atelier and couriers rest). */
function addDays(from: Date, days: number) {
  const d = new Date(from);
  let left = days;
  while (left > 0) {
    d.setUTCDate(d.getUTCDate() + 1);
    if (d.getUTCDay() !== 0) left--;
  }
  return d.toISOString().slice(0, 10);
}

/** What delivery to a pincode costs and when it arrives, for these pieces. null: the house does not deliver there. */
export function quote(pincode: string, lines: DeliveryLine[], zones: Zone[], today = new Date()): DeliveryQuote | null {
  const z = zoneFor(pincode, zones);
  if (!z) return null;
  const subtotal = lines.reduce((n, l) => n + l.unit * l.qty, 0);
  // The longest time any piece spends in the atelier (ready-to-ship pieces leave in a day)
  const atelierDays = Math.max(1, ...lines.map((l) => (l.madeToOrder || l.custom ? (l.leadTimeDays ?? 14) + (l.extraDays ?? 0) : 1)));
  const readyOnly = lines.every((l) => !l.madeToOrder && !l.custom);
  const ist = new Date(today.getTime() + 5.5 * 3_600_000);
  const standard: DeliveryOption = {
    id: "STANDARD",
    name: "Standard delivery",
    fee: fee(z, subtotal),
    from: addDays(ist, atelierDays + z.minDays),
    to: addDays(ist, atelierDays + z.maxDays),
    note: readyOnly ? "Insured, signed for on arrival" : `Includes about ${atelierDays} days in the atelier`,
  };
  const options = [standard];
  if (readyOnly && z.maxDays > 1) {
    const min = Math.max(1, z.minDays - PRIORITY.faster);
    const max = Math.max(min, z.maxDays - PRIORITY.faster);
    options.push({ id: "PRIORITY", name: "Priority delivery", fee: standard.fee + PRIORITY.fee, from: addDays(ist, 1 + min), to: addDays(ist, 1 + max), note: "Dispatched first, by air where possible" });
  }
  return { zone: z.name, state: stateOf(pincode), cod: z.codEnabled, atelierDays, options };
}
