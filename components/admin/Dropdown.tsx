"use client";

import { useEffect, useId, useRef, useState } from "react";
import { CheckIcon, ChevronDownIcon } from "./icons";

export type DropdownOption = { value: string; label: string };

/**
 * A choice from a short list, in the admin's own style (the browser's own list ignores it): a button
 * showing the choice, a panel of options under it. Keyboard: arrows to move, Enter to choose, Escape
 * to close, typing a letter jumps to it. Sends its value as a hidden field when given a name.
 */
export function Dropdown({ value, options, onChange, label, name, className = "", placeholder }: { value: string; options: DropdownOption[]; onChange: (value: string) => void; label: string; name?: string; className?: string; placeholder?: string }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const id = useId();
  const current = options.find((o) => o.value === value);

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", away);
    return () => document.removeEventListener("mousedown", away);
  }, [open]);
  useEffect(() => {
    if (open) list.current?.querySelector<HTMLElement>(`[data-i="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  const show = () => {
    setActive(Math.max(0, options.findIndex((o) => o.value === value)));
    setOpen(true);
  };
  const pick = (i: number) => {
    onChange(options[i].value);
    setOpen(false);
  };
  const key = (e: React.KeyboardEvent) => {
    if (!open && ["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
      e.preventDefault();
      return show();
    }
    if (!open) return;
    if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(options.length - 1, a + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      pick(active);
    } else if (e.key === "Tab") setOpen(false);
    else if (e.key.length === 1) {
      const i = options.findIndex((o, k) => k > active && o.label.toLowerCase().startsWith(e.key.toLowerCase()));
      const j = i >= 0 ? i : options.findIndex((o) => o.label.toLowerCase().startsWith(e.key.toLowerCase()));
      if (j >= 0) setActive(j);
    }
  };

  return (
    <div ref={box} className={`relative ${className}`}>
      {name && <input type="hidden" name={name} value={value} />}
      <button
        type="button"
        role="combobox"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-activedescendant={open ? `${id}-${active}` : undefined}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={key}
        className={`flex min-h-[2.375rem] w-full items-center justify-between gap-3 rounded-[10px] border bg-house-white px-3.5 text-left text-[0.84rem] text-world-text shadow-[0_1px_1px_rgba(22,18,14,0.03)] outline-none transition-[border-color,box-shadow] duration-200 hover:border-world-text/25 focus-visible:border-house-gold-deep focus-visible:shadow-[0_0_0_3px_color-mix(in_srgb,var(--house-gold)_24%,transparent)] ${open ? "border-house-gold-deep" : "border-world-text/[0.14]"}`}
      >
        <span className={`truncate ${current ? "" : "text-world-muted"}`}>{current?.label ?? placeholder ?? label}</span>
        <ChevronDownIcon className={`shrink-0 text-[0.8rem] text-world-muted transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <ul
          ref={list}
          id={`${id}-list`}
          role="listbox"
          aria-label={label}
          className="absolute left-0 top-[calc(100%+6px)] z-40 max-h-72 min-w-full overflow-y-auto rounded-[12px] border border-(--admin-line) bg-house-white p-1 shadow-[0_18px_40px_-16px_rgba(22,18,14,0.3)] motion-safe:animate-[admin-toast-in_0.15s_ease-out]"
        >
          {options.map((o, i) => {
            const on = o.value === value;
            return (
              <li
                key={o.value || "_"}
                id={`${id}-${i}`}
                data-i={i}
                role="option"
                aria-selected={on}
                onMouseEnter={() => setActive(i)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(i)}
                className={`flex min-h-9 cursor-pointer items-center justify-between gap-4 whitespace-nowrap rounded-lg px-3 text-[0.84rem] transition-colors ${i === active ? "bg-house-gold/[0.1]" : ""} ${on ? "font-medium text-world-text" : "text-world-text/85"}`}
              >
                {o.label}
                {on && <CheckIcon className="text-[0.75rem] text-house-gold-deep" />}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
