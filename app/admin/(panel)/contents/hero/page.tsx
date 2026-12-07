import type { Metadata } from "next";
import { requireAdmin } from "@/lib/admin/auth";
import { loadHero } from "@/lib/commerce/house";
import { HeroEditor } from "@/components/admin/HeroEditor";
import { PageBody, PageHeader } from "@/components/admin/PageHeader";

export const instant = false;
export const metadata: Metadata = { title: "Home page pictures" };

/** The home page's opening photographs, chosen by the house. */
export default async function HeroPage() {
  await requireAdmin("contents");
  return (
    <>
      <PageHeader title="Home page pictures" subtitle="The photographs of the home page's opening. The animation stays as it is." back={{ href: "/admin/contents", label: "Contents" }} />
      <PageBody>
        <HeroEditor current={await loadHero()} />
      </PageBody>
    </>
  );
}
