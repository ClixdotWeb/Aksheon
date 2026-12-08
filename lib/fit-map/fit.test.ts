import { test } from "node:test";
import assert from "node:assert/strict";
import { alternativeFor, compareSizes, estimateFitBody, explainFit, fitMap, fitSize, hitsAt, outsideChart, rulesFor, statusOf, templateChart, type FitBody } from "./fit";

// Run with: npm test

const womanM: FitBody = { heightCm: 162, chest: 88, waist: 72, hip: 97, shoulder: 37, arm: 57 };
const manM: FitBody = { heightCm: 175, chest: 96, waist: 84, hip: 98, shoulder: 44, arm: 63 };
const zone = (fit: ReturnType<typeof fitSize>, z: string) => fit.zones.find((x) => x.zone === z)!;

test("the reference bodies come out as the references", () => {
  assert.deepEqual(estimateFitBody({ heightCm: 162, weightKg: 22 * 1.62 ** 2, sex: "women" }), { ...womanM });
  const m = estimateFitBody({ heightCm: 175, weightKg: 23.5 * 1.75 ** 2, sex: "men" });
  assert.equal(m.shoulder, 44);
  assert.equal(m.arm, 63);
});


test("statusOf: the five steps and their edges", () => {
  const t = { right: 3, far: 8 };
  assert.deepEqual([-9, -8, -4, -3, 0, 3, 4, 8, 9].map((d) => statusOf(d, t)), [-2, -1, -1, 0, 0, 0, 1, 1, 2]);
});

test("the reference woman in a top: M is the best fit, and M is just right everywhere", () => {
  const rules = rulesFor("women", "top", "long");
  const r = fitMap({ body: womanM, chart: templateChart("women", "top"), fit: "regular", rules });
  assert.equal(r.recommendedSize, "M");
  const m = r.sizes.find((s) => s.size === "M")!;
  for (const z of m.zones) assert.equal(z.status, 0, `${z.zone} ${z.differenceCm}`);
  assert.ok(m.score >= 90 && m.verdict === "Great fit");
  // Smaller sizes go tight, larger loose
  assert.ok(zone(r.sizes[0], "chest").status < 0);
  assert.equal(zone(r.sizes[5], "chest").status, 2);
});


test("a tall shopper: sleeves and length read short, in cm, and say where the hem falls", () => {
  const tall: FitBody = { ...manM, heightCm: 190, arm: 63 + 0.36 * 15 };
  const f = fitSize(tall, templateChart("men", "kurta")[2], "regular", rulesFor("men", "kurta", "long"));
  const sleeve = zone(f, "sleeve");
  const length = zone(f, "length");
  assert.ok(sleeve.differenceCm < -4 && sleeve.label.endsWith("cm short"));
  assert.ok(length.status < 0 && /cm short$/.test(length.label));
  assert.equal(typeof length.hits, "string");
  assert.equal(length.statusText, length.status === -2 ? "Too short" : "A little short");
});

test("the zone output carries the numbers for the tooltip", () => {
  const f = fitSize(womanM, templateChart("women", "top")[3], "regular", rulesFor("women", "top", "long"));
  const chest = zone(f, "chest");
  assert.equal(chest.bodyCm, 88);
  assert.equal(chest.garmentCm, 105);
  assert.equal(chest.easeCm, 17);
  assert.equal(chest.differenceCm, 7);
  assert.equal(chest.label, "Relaxed");
});

test("bottoms have no chest, shoulder or sleeve zones; sleeveless tops no sleeve", () => {
  const b = fitSize(womanM, templateChart("women", "bottom")[2], "regular", rulesFor("women", "bottom", "none"));
  assert.deepEqual(b.zones.map((z) => z.zone), ["waist", "hip", "length"]);
  const s = fitSize(womanM, templateChart("women", "top")[2], "regular", rulesFor("women", "top", "none"));
  assert.ok(!s.zones.some((z) => z.zone === "sleeve"));
});

test("compareSizes describes the change between two sizes", () => {
  const chart = templateChart("women", "top");
  assert.equal(compareSizes(chart, "L", "M"), "L vs M: looser at the shoulders, chest, waist and hips, sleeves 1 cm longer, the length 1 cm longer.");
  assert.match(compareSizes(chart, "S", "M")!, /^S vs M: closer at/);
  assert.equal(compareSizes(chart, "M", "M"), null);
});

test("the alternative, the edges of the chart and the sentence", () => {
  const chart = templateChart("women", "top");
  const rules = rulesFor("women", "top", "long");
  const between: FitBody = { ...womanM, chest: 91, waist: 74, hip: 100 };
  const alt = alternativeFor(fitMap({ body: between, chart, fit: "regular", rules }));
  assert.ok(alt && /^Choose (L|S|M) for a (roomier|closer) fit$/.test(alt.note));
  const big: FitBody = { ...womanM, chest: 130, waist: 115, hip: 135 };
  assert.equal(outsideChart(fitMap({ body: big, chart, fit: "regular", rules })), "above");
  const m = fitMap({ body: womanM, chart, fit: "regular", rules }).sizes[2];
  assert.match(explainFit(m), /M sits just right on the shoulders, chest, waist and hips\.$/);
});

test("hitsAt names the nearest landmark", () => {
  assert.equal(hitsAt(0.62), "mid-thigh");
  assert.equal(hitsAt(0.73), "knee");
  assert.equal(hitsAt(0.97), "ankle");
});

test("the shape answers move only their own measurements", () => {
  const base = { heightCm: 186, weightKg: 70, sex: "men" as const };
  const a = estimateFitBody(base);
  const broad = estimateFitBody({ ...base, shoulders: "broad" });
  const rounded = estimateFitBody({ ...base, stomach: "rounded" });
  const flat = estimateFitBody({ ...base, stomach: "flat" });
  const curvy = estimateFitBody({ ...base, hips: "curvy" });
  const straight = estimateFitBody({ ...base, hips: "straight" });
  assert.equal(broad.shoulder - a.shoulder, 2.5);
  assert.equal(broad.waist, a.waist);
  assert.equal(rounded.waist - a.waist, 5);
  assert.equal(a.waist - flat.waist, 5);
  assert.equal(curvy.hip - a.hip, 4);
  assert.equal(a.hip - straight.hip, 4);
  assert.equal(curvy.shoulder, a.shoulder);
  assert.equal(estimateFitBody({ ...base, weightKg: 90 }).arm, a.arm); // arm length follows height only
  assert.ok(a.arm > 63);
});

test("broad shoulders make the shoulder zone tighter in the same size", () => {
  const chart = templateChart("men", "top");
  const rules = rulesFor("men", "top", "long");
  const at = (shoulders: "narrow" | "average" | "broad") => zone(fitSize(estimateFitBody({ heightCm: 175, weightKg: 72, sex: "men", shoulders }), chart[2], "regular", rules), "shoulder").differenceCm;
  assert.ok(at("broad") < at("average") && at("average") < at("narrow"));
});

test("fit preference sets the target ease: snug −2, regular 0, relaxed +4", () => {
  const chart = templateChart("men", "top");
  const rules = rulesFor("men", "top", "long");
  const chest = (fit: "snug" | "regular" | "relaxed") => zone(fitSize(manM, chart[2], fit, rules), "chest").differenceCm;
  assert.equal(chest("snug") - chest("regular"), 2);
  assert.equal(chest("regular") - chest("relaxed"), 4);
  // Relaxed: the larger sizes score better than at regular
  const score = (fit: "regular" | "relaxed", i: number) => fitMap({ body: manM, chart, fit, rules }).sizes[i].score;
  assert.ok(score("relaxed", 3) > score("regular", 3));
  assert.equal(fitMap({ body: manM, chart, fit: "relaxed", rules }).sizes.find((s) => s.size === "L")!.zones.find((z) => z.zone === "chest")!.status, 0);
});
