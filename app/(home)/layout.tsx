import { house } from "@/themes";
import { WorldFrame } from "@/components/house/WorldFrame";

// Home only: the page opens on a full-screen photograph, so the nav floats over it.
export default function HomeLayout({ children }: { children: React.ReactNode }) {
  return (
    <WorldFrame theme={house} overlayNav>
      {children}
    </WorldFrame>
  );
}
