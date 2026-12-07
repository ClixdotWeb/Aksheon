import type { Metadata } from "next";
import { Cormorant_Garamond, Jost, Oswald, Parisienne } from "next/font/google";
import "./globals.css";
import { SmoothScroll } from "@/components/motion/SmoothScroll";
import { TextReveal } from "@/components/motion/TextReveal";
import { CatalogueSync } from "@/components/commerce/CatalogueSync";
import { CampaignCapture } from "@/components/commerce/CampaignCapture";
import { loadCatalogue } from "@/lib/commerce/catalogue";

// House typography — CLAUDE.md §2.5. next/font self-hosts these at build time.
const cormorant = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin"],
  weight: ["300", "400"],
  style: ["normal", "italic"],
  display: "swap",
});

const jost = Jost({
  variable: "--font-jost",
  subsets: ["latin"],
  display: "swap",
});

const parisienne = Parisienne({
  variable: "--font-parisienne",
  subsets: ["latin"],
  weight: "400",
  display: "swap",
});

// The Future's display face: tall and condensed, for its lookbook wordmarks.
const oswald = Oswald({
  variable: "--font-oswald",
  subsets: ["latin"],
  weight: ["300", "400"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Akshéon — The House of Akshat Nair",
    template: "%s — Akshéon",
  },
  description:
    "The luxury fashion house of Akshat Nair. Couture, ready-to-wear, bespoke, and private styling.",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const catalogue = await loadCatalogue();
  return (
    <html
      lang="en"
      // The head script adds a class before React loads (the text reveal); expected, not a mismatch.
      suppressHydrationWarning
      className={`${cormorant.variable} ${jost.variable} ${parisienne.variable} ${oswald.variable} h-full antialiased`}
    >
      <head>
        {/* Text that rises in: marked before the first paint so it never flashes; if the
            reveal script fails to start, everything is shown after 3.5s. */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "document.documentElement.classList.add('tr-js');setTimeout(function(){if(!window.__trLive)document.documentElement.classList.remove('tr-js')},3500);",
          }}
        />
      </head>
      <body className="min-h-full">
        <CatalogueSync products={catalogue} />
        <CampaignCapture />
        <SmoothScroll />
        <TextReveal />
        {children}
      </body>
    </html>
  );
}
