import { themeToCssVars, type AnyTheme } from "@/themes";
import { Nav } from "./Nav";
import { Footer } from "./Footer";

/**
 * The house shell (nav, footer) re-tinted by a world's tokens — CLAUDE.md §3.6.
 * Used by the (house) and (home) layouts with the house theme, and by Element/product
 * layouts with the matching world theme. `overlayNav` floats the nav over a full-screen hero.
 */
export function WorldFrame({
  theme,
  children,
  overlayNav = false,
  footer = true,
}: {
  theme: AnyTheme;
  children: React.ReactNode;
  overlayNav?: boolean;
  /** Immersive pages (the collection doors) end without a footer. */
  footer?: boolean;
}) {
  return (
    <div
      data-element={theme.id}
      style={themeToCssVars(theme)}
      // `isolate`: a page's fixed backdrop (z-index −1) then sits above this frame's base
      // colour and beneath every section.
      className="isolate flex min-h-screen flex-col overflow-x-clip bg-world-bg font-sans text-world-text"
    >
      <Nav overlay={overlayNav} />
      <main className="flex-1">{children}</main>
      {footer && <Footer />}
    </div>
  );
}
