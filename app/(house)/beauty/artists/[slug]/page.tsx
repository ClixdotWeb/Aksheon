import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getProfessional } from "@/lib/cms";
import { formatINR } from "@/lib/format";
import { PagePlaceholder } from "@/components/ui/PagePlaceholder";

type Props = PageProps<"/beauty/artists/[slug]">;

// Makeup artist profile — same model as stylists, type "makeup_artist" (CLAUDE.md §6.4).
export default function ArtistPage({ params }: Props) {
  return (
    <Suspense fallback={<PagePlaceholder eyebrow="Beauty" title="Your artist" />}>
      <ArtistProfile params={params} />
    </Suspense>
  );
}

async function ArtistProfile({ params }: Pick<Props, "params">) {
  const artist = await getProfessional("makeup_artist", (await params).slug);
  if (!artist) notFound();

  return (
    <PagePlaceholder
      eyebrow={artist.startingFee ? `From ${formatINR(artist.startingFee)}` : "Quotation-based pricing"}
      title={artist.name}
      intro={artist.intro}
      sections={["Photograph", "Specialisation — bridal, HD/airbrush, editorial, party", "Portfolio", "Cities & packages", "Available dates", "Reviews", "Book this Artist"]}
    />
  );
}
