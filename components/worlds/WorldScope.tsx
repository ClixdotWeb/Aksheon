import { themeToCssVars, worlds, type ElementId } from "@/themes";

/** Renders a block inside another world's tokens — e.g. a Couture campaign on the house home page. */
export function WorldScope({
  element,
  children,
  className = "",
  as: Tag = "section",
  ...rest
}: {
  element: ElementId;
  children: React.ReactNode;
  className?: string;
  as?: "section" | "div";
} & React.HTMLAttributes<HTMLElement>) {
  return (
    <Tag data-element={element} style={themeToCssVars(worlds[element])} className={`bg-world-bg text-world-text ${className}`} {...rest}>
      {children}
    </Tag>
  );
}
