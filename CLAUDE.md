# CLAUDE.md — Akshéon, The House of Akshat Nair

This file is the source of truth for building the Akshéon website. Read it fully before writing code, designing a page, or adding a feature. When a decision isn't covered here, choose the option that feels most like **walking into a luxury fashion house**, not browsing a shop.

@AGENTS.md

---

## 1. What we are building

Akshéon is the luxury fashion house of designer **Akshat Nair**. The website must feel less like an e-commerce store and more like **entering a maison**: cinematic, unhurried, editorial, and personal.

Under one brand, customers can:

1. **Discover** collections through campaign-led storytelling.
2. **Shop** ready-to-wear and couture pieces.
3. **Customize** outfits (made-to-measure / bespoke requests).
4. **Consult a stylist** online (video or phone).
5. **Book a personal stylist** for an event, in their city.
6. **Book a makeup artist** for an event.
7. **Track orders**, bookings and custom-order progress from one account.

### The core idea — "Five fashion universes under one roof"
The house is organized into **five Elements**. Each Element is its own visual world. Selecting one should feel like **stepping through a door into a different room of the house**, with its own palette, typography, motion language, and mood. The shared brand frame (logo, navigation shell, cart, account) stays consistent so the customer never feels lost.

---

## 2. Brand identity

### 2.1 Name & spelling
- Wordmark: **Akshéon** (with the acute accent on the é, as in the logo).
- In URLs, code identifiers, SEO slugs and plain-text fallbacks: **aksheon**.
- Endorsement line: **THE HOUSE OF AKSHAT NAIR** (uppercase, widely letter-spaced).
- Designer signature used on imagery: **AKSHAT NAIR** (gold serif caps).
- Never write "Aksheon" with a capital H, "AksheOn", or drop the accent in display headings.

### 2.2 Logo (from `Aksheon_Logo`)
- Gold/champagne high-contrast serif wordmark on near-black.
- A thin gold **swoosh arc** sweeps through the "A", with a small **spark of light** at its tip — this is the brand's signature gesture and can be used as a motion motif (a light that travels along the arc).
- Beneath: a thin horizontal rule broken by a **small diamond/lozenge ornament**, then the endorsement line.
- Atmosphere: a soft diagonal **beam of warm light** from the top-right corner.
- Clear space: at least the cap-height of the "A" on all sides. Never place the wordmark on busy imagery without a dark scrim.
- Needed assets (ask the client for vectors): `logo-wordmark.svg`, `logo-monogram.svg` (the "A" with arc), `ornament-divider.svg`, favicon set. Until vectors arrive, use the PNG only as a reference — do not trace it into production.

### 2.3 Brand voice
- Quiet confidence. Short sentences. Evocative, never salesy.
- Use: *maison, atelier, collection, piece, crafted, woven, appointment, private consultation*.
- Avoid: *deal, sale!!, cheap, hurry, limited offer, add to bag now*, emoji, exclamation marks.
- CTAs read like invitations: "Enter the Collection", "Discover the Piece", "Request an Appointment", "Begin Your Consultation", "Reserve Your Stylist".
- Prices are shown plainly and elegantly (e.g. `₹ 1,85,000` — Indian digit grouping for INR), never with strike-throughs or discount badges in the main experience.

### 2.4 Master brand palette (house frame — shared by every world)
Sampled from the logo and Swarnamayura campaign imagery:

| Token | Hex | Use |
|---|---|---|
| `--house-black` | `#0A0807` | Primary background of the house shell |
| `--house-ink` | `#16120E` | Raised surfaces, cards on black |
| `--house-umber` | `#4F3F2E` | Muted borders, dividers on dark |
| `--house-gold` | `#C9A56A` | Wordmark, primary accent, rules |
| `--house-gold-light` | `#E8CF94` | Hover / highlight gold, gradients |
| `--house-champagne` | `#F2E6CF` | Body text on dark, light surfaces |
| `--house-ivory` | `#FAF5EA` | Light-mode backgrounds |

Gold is an accent, never a large flat fill. Prefer gradients (`--house-gold` → `--house-gold-light`) or a subtle metallic sheen for display type.

### 2.5 House typography
- **Display**: a refined high-contrast serif close to the logo (e.g. *Cormorant Garamond*, *Bodoni Moda*, or a licensed face like *Canela* / *Ogg* if budget allows). Light/regular weights only.
- **Label / small caps**: a clean geometric sans with wide tracking (e.g. *Jost*, *Montserrat*, *Neue Haas*), uppercase, `letter-spacing: 0.3em–0.45em` — mirrors "THE HOUSE OF AKSHAT NAIR".
- **Script accent** (sparingly, only for taglines like "The Golden Soul of India"): a light handwritten script (e.g. *Parisienne* / *Italianno* class).
- **Body**: the sans at 16–18px, line-height 1.6–1.7.
- Self-host fonts (`next/font` or `@font-face` with `font-display: swap`). Max 3 families per page, including the world's own fonts.

---

## 3. The Five Elements — five worlds

Every Element has the **same page anatomy** (Section 4) but a **different skin**: palette, fonts, motion, transitions, textures, and cursor/hover behaviour. Implement each world as a theme object + a motion preset, not as five copied codebases.

### 3.1 Aksheon: The Couture
**Mood:** Royal, timeless, sophisticated, extravagant.
- **Palette:** deep black/bronze, antique gold, ivory silk, candle-warm umber. (Swarnamayura lives here — see Section 5.)
- **Type:** high-contrast didone/old-style serif in all caps for titles; italic serif for story text.
- **Textures:** distressed bronze/plaster backgrounds, dark botanical silhouettes in corners, gilded hairline frames, museum-gallery atmosphere.
- **Motion:** slow and ceremonial (600–1200ms, ease `cubic-bezier(0.22, 1, 0.36, 1)`).
  - Curtain/veil reveal on entry; light sweeps diagonally across hero (echo of logo beam).
  - Images rise gently with a slight scale-down (1.08 → 1.0) and fade.
  - Gold rules "draw" themselves left → right; ornaments fade in last.
  - Hover on product: soft gold glow edge + slow zoom; never bouncy.
- **Entry transition:** screen dims to black, a single gold line of light crosses, opens into the world.

### 3.2 Aksheon: The Fit
**Mood:** Young, energetic, confident, effortless.
- **Palette:** clean off-white and graphite with one bold accent (e.g. electric cobalt or signal coral — to be confirmed with the client), keeping a thin gold thread as the house link.
- **Type:** bold condensed or grotesk sans for headlines; tight, punchy, sometimes oversized/cropped.
- **Textures:** flat colour fields, crisp shadows, street/studio photography, kinetic type.
- **Motion:** snappy and rhythmic (200–450ms, spring with light damping).
  - Marquee/ticker headlines, horizontal scroll product rails, split-text that slides in by word.
  - Images snap into a grid; quick hover flips to the back view.
  - Magnetic buttons, cursor-following accent dot.
- **Entry transition:** fast wipe in the accent colour with headline text slamming in.

### 3.3 Aksheon: The Earth
**Mood:** Natural, peaceful, authentic, grounded.
- **Palette:** clay, sand, moss, linen, raw-cotton ecru, terracotta; low contrast.
- **Type:** warm humanist serif + soft sans; generous whitespace; sentence case.
- **Textures:** handmade paper grain, linen weave, leaf shadows, organic rounded masks (pebble-like image shapes).
- **Motion:** breathing and organic (800–1400ms, gentle ease-in-out).
  - Soft fade + blur-to-focus reveals, slow parallax of leaves/shadows.
  - Content grows from the bottom like plants; subtle sway on decorative botanicals.
  - Craft & sourcing stories (weavers, fibre, region) are central — include maker portraits.
- **Entry transition:** dappled light/leaf-shadow dissolve into a sunlit hero.

### 3.4 Aksheon: The Art
**Mood:** Creative, expressive, unconventional, imaginative.
- **Palette:** gallery white with saturated, unexpected colour blocks per drop (palette can change per capsule).
- **Type:** expressive mix — a characterful display face, editorial italic, occasional hand-drawn annotations.
- **Textures:** brushstroke and ink masks, collage cut-outs, sketches overlapping photographs (the designer's illustration sketches belong here and in Couture story sections).
- **Motion:** playful but controlled (400–900ms).
  - Brush-stroke/ink mask reveals on images; sketch → photo morph on hover.
  - Asymmetric, broken-grid layouts; elements drift at different parallax speeds.
  - Gallery mode: each product presented like an exhibited artwork with a placard (title, medium/fabric, technique, artist note).
- **Entry transition:** paint stroke sweeps across the screen and reveals the world.

### 3.5 Aksheon: The Future
**Mood:** Futuristic, innovative, technological, experimental.
- **Palette:** obsidian black, cool chrome/silver, iridescent holographic gradients, one neon accent (e.g. ultraviolet or cyan) — gold appears as a cool "platinum-gold".
- **Type:** wide/extended geometric or monospace sans; technical labels (e.g. `FABRIC 04 / TECH-SILK`).
- **Textures:** subtle grid lines, glass panels (backdrop blur), light refraction, noise.
- **Motion:** precise and digital (250–700ms, linear/expo).
  - Text scramble/decode effect for headings, scanline or glitch transitions (very subtle).
  - Optional WebGL/Three.js hero (rotating garment or fabric shader) with a static image fallback.
  - 3D tilt on product cards; data-style spec panels.
- **Entry transition:** grid materialises, pixels resolve into the hero image.

### 3.6 Rules that keep all five worlds premium
- **Decent, not gimmicky.** One signature effect per section, max. Motion supports the clothes; it never competes with them.
- Imagery is always the hero: full-bleed, large, high quality, minimal UI chrome on top.
- Every animation must respect `prefers-reduced-motion` (fall back to simple opacity fades or none).
- No layout shift from animations; animate `transform` and `opacity` only (plus clip-path/masks where needed).
- The **house shell** (top nav with wordmark, cart, account, Element switcher, footer) stays consistent across worlds, re-tinted by the world's tokens.
- Element switching is a **world transition** (Section 3.1–3.5 entry transitions), not a plain page load.

---

## 4. Site map & page anatomy

```
/                         Home — "The Maison" entrance
/elements                 The Five Elements (portal page)
/elements/[element]       Element landing (couture | fit | earth | art | future)
/elements/[element]/collections/[collection]   Collection page (e.g. swarnamayura)
/product/[slug]           Product detail page
/bespoke                  Customize / made-to-measure
/the-style                AKSHEON: The Style — personal fashion destination
/the-style/consultation   Online stylist consultation booking
/the-style/personal-stylist   Event stylist booking flow
/the-style/stylists       Choose Your Stylist (directory)
/the-style/stylists/[slug]    Stylist profile
/beauty                   Makeup artist booking (same pattern as stylists)
/beauty/artists/[slug]    Makeup artist profile
/maison                   About Akshat Nair & the house
/journal                  Editorial / campaign stories
/account                  Profile, measurements, wishlist
/account/orders           Order tracking
/account/appointments     Consultations, stylist & MUA bookings
/account/bespoke          Custom order progress
/cart, /checkout
/contact, /stores (if physical ateliers exist), legal pages
```

### 4.1 Home — "The Maison"
1. **Entrance**: dark screen → logo light-sweep animation (the arc spark travels, beam of light appears) → "Enter the House". Show only on first visit per session; skippable; under 3s.
2. **Current campaign** full-bleed (currently Swarnamayura).
3. **The Five Elements** — five doors/portals; hovering previews each world's colour, texture and motion.
4. **The Style** — stylist consultation & booking invitation.
5. **Bespoke** — "Created for you" customization teaser.
6. **Beauty** — makeup artist booking teaser.
7. **The Designer** — Akshat Nair story, signature.
8. Journal highlights, newsletter ("Join the House"), footer.

### 4.2 Element landing page — required sections (every world)
1. **Campaign banner** — full-screen hero (video or still), Element name, mood line.
2. **Collection story** — the narrative, inspiration, craft, illustrations/sketches.
3. **Product categories** — e.g. Sarees, Lehengas, Gowns, Menswear, Shirts, Trousers, Accessories (per Element).
4. **Featured pieces** — 3–6 hero products, editorial layout.
5. **Shop all** with **filters** — category, gender, size, colour, fabric, occasion, price, availability (ready-to-ship / made-to-order), sort.
6. **Collections within the Element** (e.g. Swarnamayura).
7. **Style it / Book a stylist** cross-link.

### 4.3 Collection page — same anatomy, scoped to one collection
Campaign banner, story (with sketches), lookbook (editorial image sequence), featured pieces, filtered product grid, "Complete the look" pairings, CTA to consult a stylist.

### 4.4 Product detail page (PDP)
- Large gallery (zoom, full-screen, back view, detail shots of embroidery/weave), optional video.
- Name, collection + Element, price, short poetic description.
- Size selection with size guide; **"Made to Measure"** option linking to bespoke.
- Fabric, technique (e.g. zari weave, hand embroidery), care, delivery/making time.
- "The Story of this Piece" (design sketch next to final photograph).
- "Complete the Look" (e.g. saree + blouse + belt + hat; shirt + trousers + cuff).
- Add to bag, wishlist, "Book a Styling Session for this piece", WhatsApp/concierge contact.
- Reviews (discreet), delivery estimate by pincode.

### 4.5 Bespoke / Customize
Step flow: choose base piece or start from scratch → fabric & colour → motif/embroidery (e.g. peacock placement) → blouse/shirt cut, sleeve, neckline → measurements (saved profile, guided self-measure, or atelier/virtual fitting appointment) → notes & reference images → quote request or price → confirmation. Custom orders get a progress tracker (Design approved → Fabric sourced → Embroidery → Stitching → Quality check → Dispatched).

---

## 5. Collection reference — SWARNAMAYURA, "The Golden Soul of India"

The first themed collection. Assumed to belong to **The Couture** Element (royal, timeless) — confirm with the client. Use it as the reference implementation for the Couture world.

### 5.1 Name & concept
- *Swarna* (gold) + *Mayura* (peacock) = **the golden peacock**. Tagline: *The Golden Soul of India*.
- Concept: Indian heritage textiles (Kerala kasavu–style ivory and gold) meeting vintage European glamour (boater hats, belted waists, gallery interiors). India's heritage presented like a museum treasure.

### 5.2 Signature design elements (seen in the campaign)
- **Ivory/cream silk** with small **gold butta (floral) motifs** scattered across the body.
- **Gold zari borders** — wide woven gold bands at border and pallu.
- **The golden peacock** — a large, fan-tailed peacock hand-embroidered in gold/amber on the saree pallu and on the **back of the men's shirt**. This is the collection's hero motif (use as a recurring graphic: section dividers, loader, hover icon, monogram seal).
- **Tasselled pallu edge** with gold tassels.
- Multicolour geometric/ikat-like embroidered bands on menswear cuffs and hem.

### 5.3 Looks in the campaign
- **Women — The Swarnamayura Saree:** ivory silk saree with gold butta, zari border and peacock pallu; mustard-yellow blouse (ruffle-sleeve and cap-sleeve versions, self-textured); wide **gold metallic belt** cinching the drape; gold straw **boater hat**; gold glitter heels/juttis.
- **Men — The Swarnamayura Shirt:** cropped ivory camp-collar shirt with peacock embroidery on the back and embroidered borders at sleeves and hem; worn over a **brown ribbed knit vest**; **brown high-waisted wide-leg pleated trousers** (one in a subtle check); wide **gold cuff**; brown penny loafers.
- **Couple look:** coordinated saree + shirt, with vintage gold vanity props (comb, hand mirror, compact).

Suggested product breakdown: Saree, Blouse (2 styles), Belt, Boater Hat, Shirt, Knit Vest, Trousers (2), Gold Cuff, Footwear — plus "Shop the Look" bundles: *The Golden Muse*, *The Gallery Gentleman*, *The Pair*.

### 5.4 Art direction for the Swarnamayura pages
- **Setting:** candle-lit museum gallery — tapestries, gilded frames, marble pedestals, a gold velvet chaise, carved wooden throne chair, polished stone floors.
- **Light:** warm, low-key, golden; deep shadow; skin glows.
- **Campaign cover / backgrounds:** dark distressed **bronze-gold texture** with **black botanical vine silhouettes** creeping in from the corners.
- **Title treatment:** `SWARNAMAYURA` in gold serif caps, tagline in light gold script beneath, `AKSHAT NAIR` signature at the bottom.
- **Fashion illustrations:** faceless sketch figures on the same bronze background — use in the collection story, side by side with the photo of the finished piece ("from sketch to silk").
- **Image signature:** "AKSHAT NAIR" in gold serif — bottom-centre, or vertical on a black side bar. On the website, render this signature in HTML/CSS, not baked into photos; request clean (unwatermarked) high-res files from the client.

### 5.5 Swarnamayura palette (sampled from images)

| Token | Hex | Notes |
|---|---|---|
| `--sm-night` | `#110A03` | Deepest shadow |
| `--sm-bronze-dark` | `#38230E` | Background texture base |
| `--sm-bronze` | `#734E34` | Mid texture |
| `--sm-bronze-light` | `#976B41` | Highlights in texture |
| `--sm-antique-gold` | `#B28353` | Zari, rules, icons |
| `--sm-gold` | `#E3C26F` | Title gold (SWARNAMAYURA) |
| `--sm-ivory-silk` | `#F3E7CF` | Saree body, light panels |
| `--sm-turmeric` | `#E2B724` | Blouse yellow — tiny accents only |
| `--sm-cocoa` | `#4A3327` | Trousers / menswear brown |

### 5.6 Swarnamayura-specific motion ideas
- **Loader:** the peacock's tail feathers fan open in gold line-art, then the title appears.
- **Hero:** slow diagonal light beam across the bronze texture; vines grow in from the corners (SVG path draw).
- **Story scroll:** sketch dissolves into the photograph of the same look.
- **Product hover:** golden zari shimmer passing across the card (a moving gradient mask).
- **Section dividers:** gold rule with a small peacock feather/diamond ornament.

---

## 6. AKSHEON: The Style — your personal fashion destination

Three services, one hub page (`/the-style`) presented like a private salon.

### 6.1 Online Stylist Consultation
*"Your personal style consultation, wherever you are."*

Flow:
1. Choose a consultation slot (calendar with time zones; default IST).
2. Select **video call** or **phone call**.
3. Brief: event / occasion, date, budget range, preferences (colours, silhouettes, fit concerns), optional photos/Pinterest links, sizes.
4. Pay consultation fee (or free, per business rules) → confirmation + calendar invite + meeting link.
5. Session happens (video link or phone).
6. Stylist sends **outfit recommendations and styling guidance** + a **curated selection of products** (a shareable "edit" in the customer's account, each product add-to-bag ready).
7. Option to **book a follow-up**.

### 6.2 Personalized Stylist (in-person, event-based)
*"A stylist who understands your occasion."*

Flow:
1. Choose event: **Wedding, Engagement, Cocktail, Party, Photoshoot, Personal Wardrobe**.
2. Select **city** and **service location** (home, venue, hotel, studio).
3. Browse stylist profiles & portfolios (filtered by city, event type, availability, budget).
4. Choose preferred stylist.
5. Check availability → **request a quotation** (or see fixed price).
6. Confirm booking and pay (full or advance/deposit).
7. **Location-based pricing:** price varies by city tier, travel distance, and event type. Implement as a pricing rules table (base fee × city multiplier + travel fee + event surcharge), editable by admin.

### 6.3 Choose Your Stylist — profile card & page
Every stylist profile must show:
- Professional photograph
- Name and short introduction
- Specialisation and years of experience
- Portfolio / previous work (gallery)
- Cities served
- Starting fee **or** "Quotation-based pricing"
- Available dates (live calendar)
- Customer reviews (rating + written reviews)
- **"Book this Stylist"** CTA

Directory filters: city, event type, specialisation, price range, available on date, rating.

### 6.4 Makeup Artist booking (`/beauty`)
Reuse the stylist system (same data model with `type: "makeup_artist"`). Profile fields: photo, intro, specialisation (bridal, HD/airbrush, editorial, party), experience, portfolio, cities, packages/starting fee, availability, reviews, Book CTA. Offer a **"Stylist + Makeup" combined package** for weddings and photoshoots.

### 6.5 Styling of these pages
The Style hub uses the **house palette** (black, gold, champagne) — it sits above the five worlds. Calm, appointment-book feel: cream cards on black, serif names, small-caps labels, booking steps shown as an elegant progress line with the diamond ornament.

---

## 7. Accounts, orders & tracking

- **Account:** profile, addresses, saved measurements (multiple profiles, e.g. self/partner), wishlist, saved stylist edits.
- **Orders:** status timeline (Placed → Confirmed → In Atelier (made-to-order) → Quality Check → Shipped → Out for Delivery → Delivered), courier tracking link, invoice download, returns/exchange request.
- **Bespoke tracker:** stage timeline with optional progress photos from the atelier.
- **Appointments:** upcoming/past consultations, stylist and makeup bookings, reschedule/cancel per policy, join-call button, follow-up booking.
- **Notifications:** email + WhatsApp/SMS for order and booking updates (India-first audience).
- Guest checkout allowed; prompt to create account after purchase.

---

## 8. Recommended tech stack (defaults — change only with reason)

| Layer | Default choice |
|---|---|
| Framework | **Next.js (App Router) + TypeScript** |
| Styling | **Tailwind CSS** with CSS custom properties per world (`data-element="couture"` on `<html>`/layout root) |
| Animation | **Framer Motion** (UI, page/world transitions) + **GSAP + ScrollTrigger** (scroll storytelling) + **Lenis** (smooth scroll) |
| 3D (Future only) | **React Three Fiber**, lazy-loaded, with static fallback |
| Commerce | Headless: **Shopify Storefront API** or **Medusa** (products, variants, cart, orders) |
| CMS | **Sanity** (collections, stories, lookbooks, stylist profiles, journal) |
| Bookings | Custom booking service (slots, availability, quotes) on **Postgres (Prisma)**; or Cal.com API for scheduling |
| Video calls | Google Meet/Zoom links or Daily.co embedded rooms |
| Payments | **Razorpay** (INR, UPI, cards, EMI) + Stripe for international |
| Auth | NextAuth/Auth.js or Clerk (email OTP + Google; phone OTP for India) |
| Media | Cloudinary or Next/Image with AVIF/WebP, responsive sizes |
| Hosting | Vercel |
| Analytics | GA4 / Plausible + commerce events |

### 8.1 Suggested folder structure
```
app/
  (house)/                 home, maison, journal, the-style, beauty, account
  elements/[element]/      element landing + collections + layout that sets theme
  product/[slug]/
components/
  house/                   Nav, Footer, ElementSwitcher, Logo, Ornament, Signature
  commerce/                ProductCard, ProductGrid, Filters, Gallery, Cart
  booking/                 SlotPicker, BriefForm, StylistCard, QuoteRequest
  worlds/
    couture/ fit/ earth/ art/ future/   world-specific hero, transitions, decor
  motion/                  presets, Reveal, SplitText, WorldTransition
themes/
  house.ts  couture.ts  fit.ts  earth.ts  art.ts  future.ts
  collections/swarnamayura.ts
lib/                       commerce client, cms client, pricing rules, booking
public/assets/             logo, ornaments, textures, collection imagery
```

### 8.2 Theme contract
Each world exports the same shape so components stay shared:
```ts
export type WorldTheme = {
  id: 'couture' | 'fit' | 'earth' | 'art' | 'future';
  name: string;            // "Aksheon: The Couture"
  mood: string[];          // ["Royal","Timeless","Sophisticated","Extravagant"]
  colors: { bg; surface; text; muted; accent; accentAlt; border };
  fonts: { display; body; label; script? };
  motion: { duration: number; ease: number[] | 'spring'; stagger: number;
            reveal: 'veil' | 'snap' | 'bloom' | 'brush' | 'decode' };
  transition: 'lightBeam' | 'wipe' | 'leafDissolve' | 'paintStroke' | 'pixelResolve';
  textures: { background?: string; overlay?: string; decor?: string[] };
};
```

---

## 9. Data model (core entities)

- **Element**: id, name, mood, theme ref, hero media, story.
- **Collection**: id, slug, element, name, tagline, story (rich text), campaign media, lookbook images, sketches, palette override, featured product ids.
- **Product**: slug, name, collection, element, category, gender, price (INR), variants (size/colour), fabric, technique, care, made-to-order flag + lead time, images (front/back/detail), sketch image, complete-the-look ids, customizable options.
- **Look / Bundle**: name, products, campaign image.
- **Professional** (stylist or makeup artist): type, name, photo, intro, specialisations, experience years, portfolio, cities, service locations, starting fee or quote-only, availability, rating, reviews.
- **PricingRule**: professional type, city, city tier, event type, base fee, multiplier, travel fee.
- **Booking**: type (online consult / personal stylist / makeup), customer, professional, event type, date/slot, mode (video/phone/in-person), location, brief, budget, attachments, quote, payment status, status, follow-up of.
- **Curated Edit**: booking, stylist, notes, product ids.
- **BespokeRequest**: base product, selections, measurements, references, quote, stage timeline.
- **Order**: items, payment, shipping, status timeline, tracking.

---

## 10. Quality bar

### Performance
- LCP < 2.5s on 4G mobile; CLS < 0.05. Hero media: preload a poster, lazy-load video.
- Lazy-load world-specific animation libraries and WebGL per route; never ship Future's 3D code to Couture.
- Images: AVIF/WebP, correct `sizes`, blur placeholders tinted to the world palette.

### Accessibility
- WCAG 2.2 AA. Gold-on-black text must pass contrast (use `--house-gold-light` for small text).
- Full keyboard navigation, visible focus rings styled in the world accent.
- `prefers-reduced-motion` honoured everywhere; entrance animation skippable.
- Alt text describes the garment (fabric, colour, motif), not just "model".

### Responsive
- Mobile-first: most customers will arrive on phones from Instagram. Every world transition and hero must have a mobile version that feels just as premium (simpler effects, same mood).

### SEO
- Server-rendered collection and product pages, structured data (Product, Offer, Organization, Review), Open Graph images using campaign art.

### Localisation
- Currency INR default with international currency switch; Indian number formatting; dates in IST with time-zone-aware booking.

---

## 11. Working rules for Claude (and any developer)

1. **Feel first.** Before building any page, state which world it belongs to and which motion preset it uses.
2. **Never hardcode colours or fonts** in components — always use theme tokens.
3. **One signature animation per section.** If unsure, remove motion rather than add more.
4. **Reuse the shared page anatomy** for every Element and collection; differentiate through theme, not through duplicated components.
5. **Content lives in the CMS**, not in code (except seed data for Swarnamayura during development).
6. **Booking and pricing logic is server-side**; never trust client-calculated prices.
7. Watermarks and signatures are rendered by the site, not baked into images.
8. Test every new page in all five themes and with reduced motion on.
9. Keep copy in the brand voice (Section 2.3). No discount banners or pop-ups in the luxury experience.

---

## 12. Open questions for the client

- Confirm Swarnamayura belongs to **The Couture**.
- Accent colours and campaign imagery for **The Fit, The Earth, The Art, The Future**.
- Vector logo files and licensed fonts.
- Unwatermarked high-res campaign images and any campaign video.
- Commerce platform preference (Shopify vs custom) and payment gateway account.
- Consultation fees, stylist/MUA commission model, deposit & cancellation policy.
- Cities served at launch and city-tier pricing.
- Physical atelier/store locations and whether in-store appointments are offered.
- Return/exchange policy for made-to-order and bespoke pieces.
- Languages beyond English (e.g. Hindi, Malayalam).
