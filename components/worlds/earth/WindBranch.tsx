import { HangingDresses } from "./HangingDresses";
import { Reveal } from "@/components/motion/Reveal";
import { SplitText } from "@/components/motion/SplitText";
import { WIND_ASPECT, WIND_PIECES, WIND_PLATE } from "@/lib/seed/wind-pieces";

/**
 * The branch: the season's pieces hung from a mossy branch on a pale wall, moving like cloth
 * when the cursor passes across them (see HangingDresses). The wall melts into the page.
 */
export function WindBranch() {
  return (
    <section aria-labelledby="earth-wind" className="overflow-hidden bg-[linear-gradient(180deg,var(--world-surface)_0%,var(--earth-wall)_22rem)] pb-20 pt-16 md:pb-32 md:pt-20">
      {/* The words rise letter by letter, as on the home page's "The Season's Edit" */}
      <Reveal className="mx-auto flex max-w-[1440px] flex-col gap-6 px-5 md:flex-row md:items-end md:justify-between md:px-10">
        <div>
          <p className="label-caps text-world-accent">
            <SplitText text="Light as air" />
          </p>
          <h2 id="earth-wind" className="mt-5 font-display text-[clamp(2.2rem,4.4vw,4rem)] font-light leading-[1.05] text-world-text">
            <SplitText text="Made to move" delay={150} />{" "}
            <span className="whitespace-nowrap font-script text-[1.1em] leading-none text-world-accent">
              <SplitText text="with the wind" step={45} delay={500} />
            </span>
          </h2>
        </div>
        <p className="label-caps text-[0.65rem] text-world-muted">
          <span className="[@media(hover:none)]:hidden">
            <SplitText text="Move across the pieces" by="words" delay={1000} />
          </span>
          <span className="hidden [@media(hover:none)]:inline">
            <SplitText text="Touch a piece" by="words" delay={1000} />
          </span>
        </p>
      </Reveal>

      <div className="mt-6 md:mt-4">
        <HangingDresses
          plate={WIND_PLATE}
          aspect={WIND_ASPECT}
          items={WIND_PIECES}
          alt="The season's pieces hung from a mossy branch on a pale wall: a sheer ruffled top, an ivory draped blouse, a cocoa shirt, a cocoa slip dress, a sheer black dress and an ink-dyed blouse"
        />
      </div>
    </section>
  );
}
