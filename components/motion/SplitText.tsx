import { Fragment } from "react";

/**
 * Splits text into letters or words for the entrance reveal (replica/recon.md S08–S09).
 * Pure markup — the motion is CSS, started by an enclosing <Reveal> (components/motion/Reveal.tsx).
 * Screen readers get the plain text once; the animated spans are hidden from them.
 * Line breaks: use "\n" in `text`.
 */
export function SplitText({
  text,
  by = "chars",
  step,
  delay = 0,
}: {
  text: string;
  by?: "chars" | "words";
  /** ms between pieces (defaults: 28 for letters, 70 for words) */
  step?: number;
  /** ms before the first piece */
  delay?: number;
}) {
  const ms = step ?? (by === "chars" ? 28 : 70);
  let i = 0;
  const lines = text.split("\n");

  return (
    <>
      <span className="sr-only">{text.replace(/\n/g, " ")}</span>
      <span aria-hidden style={{ ["--rv-step" as string]: `${ms}ms`, ["--rv-delay" as string]: `${delay}ms` }}>
        {lines.map((line, li) => (
          <Fragment key={li}>
            {li > 0 && <br />}
            {line.split(" ").map((word, wi, words) => (
              <Fragment key={wi}>
                {by === "words" ? (
                  <span className="rv-piece" style={{ ["--i" as string]: i++ }}>
                    {word}
                  </span>
                ) : (
                  // Keep each word whole so lines never break mid-word.
                  <span className="inline-block whitespace-nowrap">
                    {[...word].map((ch, ci) => (
                      <span key={ci} className="rv-piece" style={{ ["--i" as string]: i++ }}>
                        {ch}
                      </span>
                    ))}
                  </span>
                )}
                {wi < words.length - 1 && " "}
              </Fragment>
            ))}
          </Fragment>
        ))}
      </span>
    </>
  );
}
