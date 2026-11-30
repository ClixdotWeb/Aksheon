# Recon map: Venetian Nail Spa home page (web, desktop + mobile)

Scope: the **opening scroll sequence** of the home page (hero → rising arch → gold stripe
curtain → arched image that enlarges → statement section) and its **colour combination**.
Not the spa's content, services, booking or brand.
For: Akshéon home page (`app/(home)/page.tsx`), rebuilt with Akshéon's own imagery, copy and type.
Date: 2026-11-26

> Clean-room: one public page read in a headless browser at human pace. Reference frames are
> in `replica/screens/` (never shipped). The site's scripts and network calls were not read,
> saved or logged; the motion below is described from what a visitor sees.

## Sources

| # | source | URL | notes |
| --- | --- | --- | --- |
| 1 | marketing site, home | https://venetianspa.ca/ | 12 desktop frames (1440×900, scroll 0–2700px), 6 mobile frames (390×844). Page is 14,140px tall on desktop |
| 2 | computed styles of visible elements | same page | colours and font families, sampled per frame (`replica/screens/desk-notes.json`, `mobile-notes.json`) |

## Core loop

A visitor lands on a cinematic photograph, and the first scroll turns into a choreographed
reveal: a cream arch rises over the photo, gold stripes sweep across, and an arched window
image grows until it carries the visitor into the brand statement.

## Screens (scroll stages)

Each stage is a position in one continuous, scroll-linked sequence on `/`.

| ID | stage | scroll (desktop) | what is on screen | key components | states seen |
| --- | --- | --- | --- | --- | --- |
| S01 | Hero | 0 | Full-bleed photo; display-serif caps headline (2 lines) bottom-left; pill outline CTA; transparent nav; small vertical award badge on the right edge | Hero, PillButton, TransparentNav, EdgeBadge | desktop, mobile (mobile: gold field, no photo) |
| S02 | Arch rises | 0 → 300 | A huge cream arch (semicircular top) rises from the bottom edge over the photo; the headline drifts up faster than the scroll (parallax) | ArchMask, ParallaxText | desktop, mobile |
| S03 | Stripe curtain | 150 → 600 | Gold vertical stripes of varying width sweep in from the right like blinds, over the photo, until the background reads as solid gold | StripeCurtain | desktop only |
| S04 | Arch fills | 450 → 800 | The arch widens and grows past the viewport edges on a gold ground; inside it, small gold script "Winnipeg's Premiere Nail Spa", an ornament, and a faint watermark photo | ArchMask, Ornament, WatermarkImage | desktop, mobile |
| S05 | Window enlarges | 600 → 1250 | A small **arch-shaped image window** appears in the arch and scales up (≈0.5× → 1×) while rising through the viewport, then scrolls away | ArchWindow (scale on scroll) | desktop, mobile |
| S06 | Statement | 1250 → 1800 | Gold display-serif caps statement (2 lines), centred; short paragraph; pill outline button; watermark photo still faintly behind | Statement, PillButton | desktop, mobile |
| S07 | Next section | 2200+ | Left-aligned display statement, then a horizontal carousel of tall rounded image cards with caps labels and arrow buttons | CardCarousel | desktop |

Frames: `desk-y00000.jpg` … `desk-y02700.jpg`, `mobile-y00000.jpg` … `mobile-y01400.jpg`.

## Flows

```
F01 Visitor arrives and scrolls into the brand
    S01 hero -> S02 arch rises -> S03 stripes -> S04 arch fills -> S05 window enlarges -> S06 statement
    happy path: 0 clicks, ~1250px of scroll (about 3 wheel flicks) before the statement is readable
    edge: reduced motion (should collapse to simple fades, no pinning); fast fling scroll
          (stages must not jump or tear); resize mid-sequence; mobile (no stripes, shorter arch rise);
          landing mid-page on reload (sequence must render the right stage, not replay)
F02 Visitor acts from the hero
    S01 -> pill CTA -> booking (theirs) / collection (ours)
    happy path clicks: 1
```

## Components

| component | variants | states | used on |
| --- | --- | --- | --- |
| TransparentNav | over-image, solid | top (transparent, light text), scrolled (cream bg) | S01–S07 (Akshéon already has this) |
| PillButton | outline light (on photo), outline gold (on cream) | default, hover, focus | S01, S06 |
| ArchMask | — | rising (translateY), filling (scaleX/scale beyond viewport) | S02, S04 |
| StripeCurtain | — | entering (stripes translate/scaleX in, staggered), solid | S03 |
| ArchWindow | — | small, enlarging (scale on scroll), leaving | S05 |
| ParallaxText | — | at rest, drifting | S01–S02 |
| WatermarkImage | — | low opacity (~8–12%) behind cream | S04–S06 |
| Ornament | small gold flourish | static | S04, S06, S07 |
| EdgeBadge | — | static | all (award badge — skip) |
| CardCarousel | — | default, hover, scrolled | S07 (Akshéon has its own sections) |

## Colour and type

| role | original | Akshéon equivalent (keep our tokens) |
| --- | --- | --- |
| gold ground, stripes, display headings | `#B69F64` rgb(182,159,100) | `--house-gold` `#C9A56A`; a slightly deeper "stripe gold" can be added as a theme token if needed |
| cream arch / page | `#ECE8DF` rgb(236,232,223) | `--house-ivory` `#FAF5EA` or the house surface `#EFE6D4` |
| body text | `#333333` | `--house-ink` `#16120E` |
| light text on photo | `#FFFFFF` | `--house-ivory` |
| display face | "Beautique Display" (commercial, licensed) | **do not use** — Cinzel (hero) / Cormorant Garamond (statement), both already self-hosted |
| body face | Inter | Jost (already self-hosted) |

## Inferred data model

None needed — this slice is presentational. Content is static per campaign:

```
HeroSequence  image (hero photo), headline, cta {label, href},
              archLine (small script line), windowImage, watermarkImage,
              statement {title, body, cta}
              evidence: S01–S06
              confidence: high (it is the content we will write into the CMS later)
```

## Mapping onto Akshéon (proposal for /replica-architect → build)

| stage | Akshéon content |
| --- | --- |
| S01 | Existing hero: veil photograph, "WOVEN IN LIGHT" in Cinzel, Discover the Collection |
| S02 | An ivory arch rises over the veil photo — echoes the photograph's own arches |
| S03 | Gold stripes sweep across, read as **zari bands** (the Swarnamayura motif), not blinds |
| S04 | Arch fills on gold; inside: "The House of Akshat Nair" in small caps, diamond ornament, faint watermark of gold embroidery |
| S05 | Arched window with the haveli balcony photograph grows to full arch size |
| S06 | Statement in Cormorant caps, e.g. "HERITAGE, WORN BEAUTIFULLY", a short paragraph, outline pill → The Maison |

## Feature matrix

See `features.csv`. Must: 9, should: 5, could: 3, skip: 4.

## Out of scope (cannot or should not be cloned)

- Their photography, copy, logo, name and the "Beautique Display" font — owned or licensed.
- The award badge (an awards-site nomination belongs to them).
- Their services, booking, gift cards and location content — not part of this slice.
- Their site's code: rebuilt from observed behaviour only.

## Size

Stages 7, flows 2, entities 1 (static content). Hard parts:
1. Scroll-linked choreography that stays smooth at 60fps (pinning + scrubbed transforms) — GSAP ScrollTrigger, per CLAUDE.md §8.
2. The arch growing beyond the viewport without layout shift (transform/clip-path only, §3.6).
3. A reduced-motion and a mobile version that feel as premium (§10), and a correct state when the page reloads mid-sequence.

Size: **S** (two to three days including mobile and reduced motion).

## Addendum (2026-11-26): text and card entrance animations

Observed with timed bursts after scrolling a section into view (`replica/screens/text-*.jpg`,
`cards-*.jpg`, `heading-*.jpg`, 160–180ms apart).

| ID | element | behaviour | timing (approx.) |
| --- | --- | --- | --- |
| S08 | Display headings | Letters rise slightly and fade in, one after another (mobile frame `mobile-y01400` caught "CO…M" mid-rise) | ~25–35ms per letter, ~700ms each |
| S09 | Subtitle line | Words fade in left to right ("From" → "From fingertips to a" → full line) | ~60–80ms per word |
| S10 | Service cards | Each card grows from its top-left corner (small → full size), staggered left to right; the card's caps label then appears letter by letter | ~180ms between cards, ~900ms per card |

Feature rows added to `features.csv`: heading letter reveal, subtitle word reveal, card grow-in.
One heading/body/button style across the site (from the S06 statement) is an Akshéon decision,
not something taken from the original.

---

# Recon map: Thorgal home "doors" (web, desktop)

Scope: the home page's door sequence — five full-screen scenes, one per section of the
site, moved through one scroll gesture at a time — rebuilt for Akshéon's five collections
on `/elements`. Not their artwork, typography, logo, navigation or content.
For: Akshéon `/elements` (The Collections). Date: 2026-11-27.

> Clean-room: one public page, visited as a visitor (clicked the intro button, used the
> mouse wheel at human pace). Frames in `replica/screens/tw-*.jpg` (scene per gesture) and
> `tt-*.jpg` (130ms burst during a transition). No scripts or network calls read or saved.

## Sources

| # | source | URL | notes |
| --- | --- | --- | --- |
| 1 | marketing site, home | https://www.thorgal.com/ | intro gate + 5 door scenes, 1440×900; page does not scroll natively (scrollY stays 0, document 900px) — the wheel drives scenes |

## Screens

| ID | screen | how to reach | what is on screen | key components |
| --- | --- | --- | --- | --- |
| T01 | Intro gate | load | Pale textured cover, logo, one dark CTA ("Découvrir") | GateButton |
| T02–T06 | Door scenes 1–5 | each wheel gesture | Full-bleed illustrated landscape with a central carved doorway; a small "PORTE 0n" tag; huge white caps title centred over the door; dark rectangular CTA with ornamental flourishes either side; "scroll to explore" + thin vertical line at the bottom; vertical diamond rail on the left (active diamond outlined + its label) | SceneLayer, DoorTitle, OrnamentCTA, ProgressRail, ScrollHint |
| T07 | Loop | after scene 5 | returns to scene 1 | — |

## Flows

```
F03 Visitor moves through the five doors
    T01 -> click -> T02 -> wheel -> T03 -> wheel -> T04 -> wheel -> T05 -> wheel -> T06 (-> T02)
    happy path: 1 click + 1 gesture per scene; CTA on each scene leads into that section
    edge: fast repeated wheel (must not skip scenes), touch swipe, keyboard, reduced motion
```

## Motion

- **Scene change:** the incoming scene is revealed through organic **ink/brush masks** — patches
  of the outgoing scene dissolve in irregular blots (`tt-02-b0`), and a diagonal brush stroke
  sweeps across at the start of a change (`tt-02-b2`). No slide, no plain fade.
- **Title** appears after the scene has formed (absent in `b0`, present in `b1`); CTA is
  visible early.
- **One scene per gesture** (snapping), looping after the last.

## Out of scope

Their illustrations, the "Artifex Hand" licensed typeface, logo, nav ("Menu", "Actualités"),
the "PORTE 0n" tag (client asked to drop it), sound toggle, and the loop back to scene 1
(a collections page should end, not loop).

### Doors follow-up (2026-11-27)

Re-read of `tw-*` / `tt-*` frames against the first build:
- **Scenes are full-bleed.** The artwork fills the whole viewport; there is no small framed
  image. (First build used a central arched frame on a blurred backdrop — corrected.)
- **Vanishing, not spreading.** In `tt-02-b0` the outgoing scene breaks up in many scattered
  ink patches at once, which grow and merge until it is gone (not one blot from the centre).
  Rebuilt as nine ink blots at scattered positions, each growing on its own slight delay.
- **The page is only the doors.** No footer on the collections page; the nav stays
  transparent over every scene.

---

# Recon addendum (2026-11-28): dsgn interior home, the image-panel motion only (web, desktop)

Scope agreed with the user: the movement of the full-screen image panels on https://dsgninterior.se/en, to
reproduce with four Akshéon images on The Earth page. The headline text that moves over the panels is out
of scope (the user does not want it). Observed by reading the public page in a browser at a few scroll
positions; no code, bundles or network calls were read or saved.

## Sources

| source | URL | what it gave |
| --- | --- | --- |
| marketing site (home) | https://dsgninterior.se/en | the panel motion, measured from the rendered page |
| screenshots | replica/screens/dsgn-0000.jpg … dsgn-3600.jpg | reference only, never shipped |

## Screens

| ID | screen | how you get there | purpose | key components | states seen |
| --- | --- | --- | --- | --- | --- |
| S30 | home, project stack | / (scroll) | show projects one full-screen image at a time | hero video, 7 full-screen image panels, fixed footer lines | desktop, scrolled 0–3600px |

## Motion (measured at 1440×900, smooth scrolling on)

- Each panel is a full-viewport image (900px tall), laid out one after another.
- Panels are moved with translateY so they travel slower than the page: a panel whose layout top is d px
  below the viewport top is shifted by −0.6·d, i.e. it sits at 0.4·d (measured: d=600 → −360px, d=300 →
  −180px, d=−300 → +180px).
- Visible result: the boundary between one picture and the next sweeps up at about half the scroll speed,
  and the picture inside a panel moves at about 0.4× — it is revealed rather than carried. The next panel
  covers the previous one as it rises.
- No scaling or clip-path on the images; transform only. Smooth scrolling (inertia) on the page.

## Flows

F30 Visitor scrolls the projects: S30 panel 1 → panel 2 rises over it → … (one scroll gesture per panel).

## Components

| name | variants | states | used on |
| --- | --- | --- | --- |
| Full-screen image panel | photo, video | entering (rising), settled, covered | S30 |

## Mapping onto Akshéon

The Earth: four "editorial card" slides (photo backdrop + card with the look laid on its side + paper half
with a close crop), stacked: each slide rises over the previous one while its photograph moves more slowly
than its frame; the covered slide drifts up and dims a little. Pinned (sticky) so one gesture = one slide.

## Out of scope

| item | reason |
| --- | --- |
| headline text motion over the panels | not wanted by the user |
| the site's photographs, copy, logo | owned by the site; Akshéon uses its own images |

## Size

S: one component (a scroll-driven stack), four slides, no data model.

---

## Follow-up: the "scene wipe" (https://snapa.sites.uprock.pro/), for the home banners

Source: the public page, read at human speed in a headless browser; screenshots in
`replica/screens/scene-wipe/` (reference only, never shipped).

**What it does.** Between "Flat Base + Stability" and "Physical Shutter Button" the full-screen
scene holds still while the page scrolls, and the next scene is uncovered over it along a
straight diagonal edge. The edge enters at the bottom-right corner and sweeps to the top-left
(t00: a sliver at the bottom-right; t01: the edge across the middle; t02: only the top-left
corner of the old scene left). The new heading is in place as the edge passes; its paragraph
fades in just after (t02 has the heading but not yet the paragraph; t05 has both).

**How Akshéon uses it.** `components/home/BannerStage.tsx`: The Style and Beauty as two
full-screen banners on one sticky stage (230svh tall: a pause, the wipe, a pause), scrubbed to
the scroll. The edge is a clip-path polygon with a 55% slant; Beauty's picture settles
1.12 → 1 during the wipe and its words rise after it. Desktop with motion only; phones,
tablets and reduced motion show the two banners one after the other. Tabbing into the hidden
banner jumps the scroll so it is in view.

| feature | priority | original | clone | notes |
| --- | --- | --- | --- | --- |
| Full-screen scenes held while scrolling | must | yes | yes | CSS sticky stage |
| Diagonal wipe from bottom-right | must | yes | yes | clip-path, scrubbed |
| New words arrive after the edge | should | yes | yes | rise + fade |
| Same on phones | could | yes | no | banners are taller than a phone screen; stacked instead |
