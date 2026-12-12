import { notFound } from "next/navigation";
import { ELEMENT_IDS, isElementId, worlds } from "@/themes";
import { WorldFrame } from "@/components/house/WorldFrame";
import { NextCollection } from "@/components/worlds/NextCollection";
import { ComingSoon } from "@/components/worlds/ComingSoon";
import { ROMAN } from "@/components/house/navigation";
import { isComingSoon } from "@/lib/launch";
import { photo, WORLD_PHOTO } from "@/lib/media";

// Sets the world theme for an Element and everything beneath it (CLAUDE.md §3, §8.2).
// Unknown elements 404 via isElementId (dynamicParams is not allowed with Cache Components).

// The whole frame (palette, fonts, nav) depends on which Element it is, and all five are built ahead of time,
// so there is no neutral placeholder to show first: these routes may wait for their params.
export const instant = false;

export function generateStaticParams() {
  return ELEMENT_IDS.map((element) => ({ element }));
}

export default async function ElementLayout({ children, params }: LayoutProps<"/elements/[element]">) {
  const { element } = await params;
  if (!isElementId(element)) notFound();
  // A world not yet open (lib/launch.ts) shows its coming-soon door on every page beneath it; its own
  // pages stay as they are, ready for the day it opens.
  if (isComingSoon(element)) {
    return (
      <WorldFrame theme={worlds[element]} overlayNav>
        <ComingSoon world={worlds[element]} eyebrow={`Collection ${ROMAN[ELEMENT_IDS.indexOf(element)]} of V`} photo={photo(WORLD_PHOTO[element])} />
        <NextCollection current={element} />
      </WorldFrame>
    );
  }
  // Every world opens on a full-screen hero, so the nav floats over it — except The Future,
  // whose lookbook opens on white under a solid nav.
  return (
    <WorldFrame theme={worlds[element]} overlayNav={element !== "future"}>
      {children}
      {/* Every collection ends with a button to the next one (The Couture places its own) */}
      {element !== "couture" && <NextCollection current={element} />}
    </WorldFrame>
  );
}
