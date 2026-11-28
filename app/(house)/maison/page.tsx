import { PagePlaceholder } from "@/components/ui/PagePlaceholder";

export const metadata = { title: "The Maison" };

export default function Page() {
  return (
    <PagePlaceholder
      eyebrow="About Akshat Nair & the house"
      title="The Maison"
      sections={["The designer","The atelier","The five Elements"]}
    />
  );
}
