import { notFound } from "next/navigation";
import { PagePlaceholder } from "@/components/ui/PagePlaceholder";

const LEGAL_PAGES = {
  privacy: "Privacy Policy",
  terms: "Terms of Service",
  "shipping-returns": "Shipping & Returns",
} as const;

export function generateStaticParams() {
  return Object.keys(LEGAL_PAGES).map((slug) => ({ slug }));
}

export default async function LegalPage({ params }: PageProps<"/legal/[slug]">) {
  const { slug } = await params;
  const title = LEGAL_PAGES[slug as keyof typeof LEGAL_PAGES];
  if (!title) notFound();
  return <PagePlaceholder eyebrow="The House" title={title} />;
}
