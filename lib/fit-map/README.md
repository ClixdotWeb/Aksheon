# Fit Map: how the answers become a size

The size finder asks for height and weight (step 1), three body-shape picture questions (step 2) and a fit preference (step 3). Everything below is a **placeholder value to tune** once real fit data is in. All the numbers live in [`size-charts.json`](./size-charts.json), so tuning needs no code change.

## 1. The body estimate

Height and weight give a starting chest, waist and hip measurement (`lib/size-engine.ts → estimateBody`), plus shoulder width and arm length (`fit.ts → estimateFitBody`). Each starts from a reference body and moves with BMI and height.

## 2. The shape answers (step 2)

Each answer adds to or takes from that estimate (`answers` in the JSON). "Average" changes nothing, and so does skipping a question.

| Question  | Answer   | Adjustment                     |
| --------- | -------- | ------------------------------ |
| Shoulders | Narrow   | shoulder −2.5 cm, chest −1 cm  |
| Shoulders | Broad    | shoulder +2.5 cm, chest +1.5 cm |
| Stomach   | Flat     | waist −5 cm                    |
| Stomach   | Rounded  | waist +5 cm, hip +1 cm         |
| Hips      | Straight | hip −4 cm                      |
| Hips      | Curvy    | hip +4 cm                      |

So "Broad shoulders" makes the same size read tighter at the shoulders, and "Rounded" tightens the waist.

## 3. The fit preference (step 3)

Each kind of piece has a regular ease: how much room the garment has over the body (`ease` in the JSON, e.g. a kurta's chest +10 cm). The preference moves that target for the girths: chest, waist and hips (`preference` in the JSON).

| Fit     | Target ease |
| ------- | ----------- |
| Snug    | −2 cm       |
| Regular | 0 (default) |
| Relaxed | +4 cm       |

"Relaxed" asks for more room, so a larger size now reads "just right" and the smaller ones read "snug".

## 4. Judging each zone

For every size and zone, the difference is garment − (body + target ease):

- Within ±`right` it is **just right**.
- Beyond ±`far` it is **too tight** or **too loose**.
- In between, it is **snug** or **relaxed**.

Both bounds are under `tolerance` in the JSON. Sleeves and length compare with where the design means them to fall, scaled to the shopper's arm length and height.

Each zone scores 0–100, and being tight costs more than being loose. The size with the best weighted score is the recommendation.

Tests: `npm test` (`fit.test.ts`).
