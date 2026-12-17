/**
 * Booking steps as a progress line with the diamond ornament (CLAUDE.md §6.5): a lozenge for each
 * step, filled once reached, joined by a hairline that draws in gold as the steps are passed.
 * A step already passed can be returned to. World: house. Motion: the rule draws (transform only).
 */
export function ProgressLine({ steps, current, onStep }: { steps: string[]; current: number; onStep?: (i: number) => void }) {
  return (
    <ol className="flex items-start" aria-label="Steps">
      {steps.map((label, i) => {
        const reached = i <= current;
        const back = onStep && i < current;
        const mark = (
          <>
            <span aria-hidden className={`size-[10px] rotate-45 border transition-colors duration-500 ${reached ? "border-world-accent bg-world-accent" : "border-world-text/35 bg-world-bg"}`} />
            <span className={`label-caps mt-3 text-center text-[0.56rem] !tracking-[0.2em] transition-colors duration-500 sm:text-[0.6rem] ${i === current ? "text-world-text" : "text-world-muted"}`}>{label}</span>
          </>
        );
        return (
          <li key={label} className="relative flex flex-1 flex-col items-center" aria-current={i === current ? "step" : undefined}>
            {i > 0 && (
              <span aria-hidden className="absolute right-1/2 top-[5px] h-px w-full bg-world-text/15">
                <span className={`absolute inset-0 origin-left bg-world-accent transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${reached ? "scale-x-100" : "scale-x-0"}`} />
              </span>
            )}
            {back ? (
              <button type="button" onClick={() => onStep(i)} className="relative flex flex-col items-center rounded-sm outline-offset-4 focus-visible:outline-2 focus-visible:outline-world-accent">
                {mark}
                <span className="sr-only">, return to this step</span>
              </button>
            ) : (
              <span className="relative flex flex-col items-center">{mark}</span>
            )}
          </li>
        );
      })}
    </ol>
  );
}
