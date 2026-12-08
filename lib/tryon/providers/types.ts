import "server-only";

/** The garment's kind, as the house words it; each provider maps it to its own. */
export type Category = "tops" | "bottoms" | "one-pieces" | "auto";

/** One try-on: the person and the garment (JPEG bytes), and what a provider may use besides. */
export type TryOnInput = {
  person: Buffer;
  garment: Buffer;
  category: Category;
  /** The garment image is the variant's own try-on photo (flat-lay, ghost mannequin, plain background). */
  flat: boolean;
  seed: number;
  /** The house's prompt (prompts/tryon_prompt.txt), for providers that take one. */
  prompt: string;
  /** A few words naming the piece, for providers that ask for a garment description. */
  description: string;
};

export class TryOnError extends Error {
  constructor(
    message: string,
    public kind: "moderation" | "pose" | "input" | "busy" | "failed",
  ) {
    super(message);
  }
}

export const dataUri = (jpeg: Buffer) => `data:image/jpeg;base64,${jpeg.toString("base64")}`;
export const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** An image from a URL the provider returned, or its inline base64. */
export async function fetchImage(out: string, headers?: Record<string, string>): Promise<Buffer> {
  if (out.startsWith("data:")) return Buffer.from(out.slice(out.indexOf(",") + 1), "base64");
  const res = await fetch(out, { headers });
  if (!res.ok) throw new TryOnError("The picture could not be fetched.", "failed");
  return Buffer.from(await res.arrayBuffer());
}
export const failed = (where: string, detail: unknown) => {
  console.error(`[tryon:${where}]`, detail);
  return new TryOnError("The try-on did not work this time. Please try again.", "failed");
};
