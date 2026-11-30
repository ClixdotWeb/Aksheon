/** The house logo (the client's wordmark with its swoosh), filled with the text colour. */
export function LogoMark({ className = "", fx }: { className?: string; fx?: string }) {
  const src = "/assets/logo/logo-wordmark.png";
  return (
    <span
      aria-hidden
      data-fx={fx}
      className={`block aspect-[1002/218] bg-current ${className}`}
      style={{ maskImage: `url(${src})`, WebkitMaskImage: `url(${src})`, maskSize: "100% 100%", WebkitMaskSize: "100% 100%", maskRepeat: "no-repeat", WebkitMaskRepeat: "no-repeat" }}
    />
  );
}
