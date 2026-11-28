import { house } from "@/themes";
import { WorldFrame } from "@/components/house/WorldFrame";

// House palette: home, The Style, beauty, bespoke, account, commerce, editorial (CLAUDE.md §6.5).
export default function HouseLayout({ children }: { children: React.ReactNode }) {
  return <WorldFrame theme={house}>{children}</WorldFrame>;
}
