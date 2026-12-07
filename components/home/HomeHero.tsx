import { Cinzel } from "next/font/google";
import { HeroSequence } from "./HeroSequence";
import { loadHero } from "@/lib/commerce/house";

// Classical Roman capitals for the hero line only (Trajan-like, per the client's reference).
const cinzel = Cinzel({ subsets: ["latin"], weight: ["400"], display: "swap" });

/**
 * Home hero: the scroll-linked opening sequence (replica/recon.md S01–S05).
 * The transparent nav floats over it (components/house/Nav.tsx).
 */
export async function HomeHero() {
  // The photographs the admin chose (Contents → Home page), or the house's own; the sequence is unchanged
  const { photo, arch } = await loadHero();
  return <HeroSequence displayClassName={cinzel.className} photo={photo} arch={arch} />;
}
