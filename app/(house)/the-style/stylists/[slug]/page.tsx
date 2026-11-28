import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getProfessional } from "@/lib/cms";
import { formatINR } from "@/lib/format";
import { PagePlaceholder } from "@/components/ui/PagePlaceholder";

type Props = PageProps<"/the-style/stylists/[slug]">;

// Stylist profile (CLAUDE.md §6.3). Streams: profiles and live availability come from the CMS/booking service.
export default function StylistPage({ params }: Props) {
  return (
    <Suspense fallback={<PagePlaceholder eyebrow="The Style" title="Your stylist" />}>
      <StylistProfile params={params} />
    </Suspense>
  );
}

async function StylistProfile({ params }: Pick<Props, "params">) {
  const stylist = await getProfessional("stylist", (await params).slug);
  if (!stylist) notFound();

  return (
    <PagePlaceholder
      eyebrow={stylist.startingFee ? `From ${formatINR(stylist.startingFee)}` : "Quotation-based pricing"}
      title={stylist.name}
      intro={stylist.intro}
      sections={["Photograph", "Specialisation & experience", "Portfolio", "Cities served", "Available dates", "Reviews", "Book this Stylist"]}
    />
  );
}
