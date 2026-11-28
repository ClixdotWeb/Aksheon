import { Cinzel } from "next/font/google";
import { HeroSequence } from "./HeroSequence";

// Classical Roman capitals for the hero line only (Trajan-like, per the client's reference).
const cinzel = Cinzel({ subsets: ["latin"], weight: ["400"], display: "swap" });

/**
 * Home hero: the scroll-linked opening sequence (replica/recon.md S01–S05).
 * The transparent nav floats over it (components/house/Nav.tsx).
 */
export function HomeHero() {
  return <HeroSequence displayClassName={cinzel.className} />;
}
