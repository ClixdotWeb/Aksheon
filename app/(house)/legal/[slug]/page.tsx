import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { PagePlaceholder } from "@/components/ui/PagePlaceholder";
import { ShippingReturns } from "@/components/house/legal/ShippingReturns";

const LEGAL_PAGES = {
  privacy: "Privacy Policy",
  terms: "Terms of Service",
  "shipping-returns": "Shipping & Returns",
} as const;

// Every page here is built ahead of time and is nothing without its slug: no placeholder to show first.
export const instant = false;

export function generateStaticParams() {
  return Object.keys(LEGAL_PAGES).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/legal/[slug]">): Promise<Metadata> {
  const title = LEGAL_PAGES[(await params).slug as keyof typeof LEGAL_PAGES];
  return title ? { title } : {};
}

export default async function LegalPage({ params }: PageProps<"/legal/[slug]">) {
  const { slug } = await params;
  const title = LEGAL_PAGES[slug as keyof typeof LEGAL_PAGES];
  if (!title) notFound();
  if (slug === "shipping-returns") return <ShippingReturns />;
  return <PagePlaceholder eyebrow="The House" title={title} />;
}
