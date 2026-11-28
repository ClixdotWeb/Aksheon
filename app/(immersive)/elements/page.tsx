import { CollectionDoors } from "@/components/worlds/CollectionDoors";

export const metadata = {
  title: "The Collections",
  description: "Five worlds, one house: The Couture, The Fit, The Earth, The Art and The Future.",
};

// The Collections — five full-screen doors, one per world (replica/recon.md, Thorgal addendum).
// Lives in the (immersive) group: the nav floats over it, transparent, and there is no footer.
export default function CollectionsPage() {
  return (
    <>
      <h1 className="sr-only">The Collections</h1>
      <CollectionDoors />
    </>
  );
}
