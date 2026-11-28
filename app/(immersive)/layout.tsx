import { house } from "@/themes";
import { WorldFrame } from "@/components/house/WorldFrame";

// Immersive pages (the collection doors): the nav floats, transparent, over full-screen
// scenes, and there is no footer — the page is only the experience.
export default function ImmersiveLayout({ children }: { children: React.ReactNode }) {
  return (
    <WorldFrame theme={house} overlayNav footer={false}>
      {children}
    </WorldFrame>
  );
}
