# Akshéon — The House of Akshat Nair

The website of the luxury fashion house Akshéon. Read [CLAUDE.md](CLAUDE.md) first: it holds the brand, the five Elements, page anatomy, data model and quality bar.

```bash
npm install
npm run dev      # http://localhost:3000
npm run build
```

Next.js 16 (App Router, Cache Components on) · TypeScript · Tailwind CSS 4.

## Structure

```
app/
  layout.tsx                  Root: fonts (Cormorant Garamond, Jost, Parisienne), metadata
  globals.css                 House tokens + --world-* tokens mapped to Tailwind
  (house)/                    House palette: home, elements portal, bespoke, the-style,
                              beauty, maison, journal, account, cart, checkout, contact,
                              stores, legal
  (worlds)/
    elements/[element]/       Element landing; layout applies the world theme
      collections/[collection]/
    product/[slug]/           PDP; layout applies the product's Element theme
components/
  house/                      WorldFrame, Nav, Footer, Logo, Ornament, Signature,
                              ElementSwitcher, Entrance
  commerce/                   ProductCard, ProductGrid, Filters, Gallery, Cart, CompleteTheLook
  booking/                    SlotPicker, BriefForm, StylistCard, QuoteRequest, ProgressLine
  motion/                     presets, Reveal, SplitText, WorldTransition
  worlds/<element>/           World-specific hero & decor (couture/swarnamayura notes)
  ui/PagePlaceholder.tsx      Scaffold-only placeholder listing each page's required sections
themes/                       WorldTheme contract, house + five worlds, collections/swarnamayura
lib/
  types.ts                    Core entities (CLAUDE.md §9)
  commerce/ cms/              Clients — backed by seed data until Shopify/Medusa and Sanity
  booking.ts pricing.ts       Server-side booking & location-based pricing
  format.ts                   ₹ formatting (en-IN), IST dates
  seed/swarnamayura.ts        Development seed data
public/assets/                logo, ornaments, textures/<world>, collections/swarnamayura
```

## How theming works

Each world is a `WorldTheme` object in `themes/`. `WorldFrame` converts it into `--world-*` CSS variables and sets `data-element` on the shell, so Tailwind utilities such as `bg-world-bg`, `text-world-accent` and `font-display` re-tint automatically. Components never hardcode colours or fonts.
