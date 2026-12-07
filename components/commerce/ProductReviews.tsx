import { loadReviews } from "@/lib/commerce/house";
import { ReviewForm } from "./ReviewForm";

/** A piece's reviews, as approved by the house, with the house's replies; and the way to write one. */
export async function ProductReviews({ productId, slug, name }: { productId: string; slug: string; name: string }) {
  const reviews = await loadReviews(productId);
  const avg = reviews.length ? reviews.reduce((n, r) => n + r.rating, 0) / reviews.length : 0;
  return (
    <section aria-labelledby="reviews-h" className="border-t border-world-border py-16 md:py-24">
      <div className="mx-auto w-full max-w-[1100px] px-5 md:px-10">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <h2 id="reviews-h" className="font-display text-[clamp(1.8rem,3vw,2.6rem)] font-light">In their words</h2>
            {reviews.length > 0 && (
              <p className="mt-2 text-[0.95rem] text-world-muted">
                <span className="text-house-gold" aria-hidden>{"★".repeat(Math.round(avg))}</span> {avg.toFixed(1)} from {reviews.length} {reviews.length === 1 ? "review" : "reviews"}
              </p>
            )}
          </div>
          <ReviewForm slug={slug} name={name} />
        </div>
        {reviews.length === 0 ? (
          <p className="mt-8 text-[0.98rem] text-world-muted">No reviews of this piece yet.</p>
        ) : (
          <ul className="mt-10 grid gap-10 md:grid-cols-2">
            {reviews.map((r) => (
              <li key={r.id} className="border-t border-world-text/15 pt-6">
                <p className="text-house-gold" aria-label={`${r.rating} out of 5`}>
                  {"★".repeat(r.rating)}
                  <span className="text-world-text/15">{"★".repeat(5 - r.rating)}</span>
                </p>
                {r.title && <p className="mt-3 font-display text-[1.3rem] font-light">{r.title}</p>}
                <p className="mt-2 text-[0.98rem] leading-relaxed">{r.body}</p>
                {r.photos.length > 0 && (
                  <div className="mt-4 flex gap-2">
                    {r.photos.map((p) => (
                      // eslint-disable-next-line @next/next/no-img-element -- a client's photograph
                      <img key={p} src={p} alt={`Worn by ${r.name}`} loading="lazy" className="size-24 object-cover" />
                    ))}
                  </div>
                )}
                <p className="label-caps mt-4 text-[0.6rem] text-world-muted">
                  {r.name} · {new Date(r.date).toLocaleDateString("en-IN", { month: "long", year: "numeric" })}
                </p>
                {r.reply && (
                  <p className="mt-4 border-l-2 border-house-gold pl-4 text-[0.92rem] leading-relaxed text-world-muted">
                    <span className="label-caps mb-1 block text-[0.58rem]">The house</span>
                    {r.reply}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
