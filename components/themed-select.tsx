"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { CheckIcon, ChevronDownIcon } from "@/components/icons";

export type SelectOption = { value: string; label: string };

/**
 * A select drawn in the site's theme, since a native <select> opens the system's own list (its highlight, box and font).
 * It is the ARIA "select-only combobox": a button that opens a listbox, with arrow keys, Home, End, Enter, Space,
 * Escape, Tab and typing a letter, and the active option announced through aria-activedescendant.
 */
export function ThemedSelect({
  value,
  options,
  onChange,
  labelledBy,
  placeholder = "",
  invalid = false,
  describedBy,
  size = "md",
}: {
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  labelledBy: string;
  placeholder?: string;
  invalid?: boolean;
  describedBy?: string;
  size?: "sm" | "md";
}) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const selected = options.findIndex((o) => o.value === value);

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  useEffect(() => {
    if (open) document.getElementById(`${id}-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [open, active, id]);

  const show = (at = Math.max(selected, 0)) => {
    setActive(at);
    setOpen(true);
  };
  const choose = (i: number) => {
    if (options[i]) onChange(options[i].value);
    setOpen(false);
  };

  const onKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    const last = options.length - 1;
    const move = (to: number) => {
      e.preventDefault();
      if (open) setActive(Math.min(Math.max(to, 0), last));
      else show(Math.min(Math.max(to, 0), last));
    };
    switch (e.key) {
      case "ArrowDown":
        return open ? move(active + 1) : move(Math.max(selected, 0));
      case "ArrowUp":
        return open ? move(active - 1) : move(Math.max(selected, 0));
      case "Home":
        return move(0);
      case "End":
        return move(last);
      case "Enter":
      case " ":
        e.preventDefault();
        return open ? choose(active) : show();
      case "Escape":
        if (open) {
          e.preventDefault();
          setOpen(false);
        }
        return;
      case "Tab":
        if (open) choose(active);
        return;
      default:
        if (e.key.length === 1 && /\S/.test(e.key)) {
          const from = open ? active : Math.max(selected, 0);
          const k = e.key.toLowerCase();
          const at = [...options.keys()].map((n) => (from + 1 + n) % options.length).find((n) => options[n].label.toLowerCase().startsWith(k));
          if (at !== undefined) move(at);
        }
    }
  };

  const height = size === "sm" ? "h-9 text-[14px]" : "h-10 text-[15px]";
  return (
    <div ref={root} className="relative">
      <button
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-labelledby={labelledBy}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        aria-activedescendant={open ? `${id}-${active}` : undefined}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={onKey}
        className={`flex w-full items-center justify-between gap-3 rounded-lg bg-lavender px-3.5 text-left text-foreground transition-colors outline-none hover:bg-sky-surface focus-visible:ring-2 focus-visible:ring-accent ${height}`}
      >
        <span className={`truncate ${selected < 0 ? "text-muted" : ""}`}>{selected < 0 ? placeholder : options[selected].label}</span>
        <ChevronDownIcon aria-hidden className={`size-4 shrink-0 text-muted transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      <ul
        id={`${id}-list`}
        role="listbox"
        aria-labelledby={labelledBy}
        hidden={!open}
        className="glass-panel absolute inset-x-0 top-full z-40 mt-1.5 max-h-72 min-w-max overflow-y-auto rounded-xl border border-line/70 p-1 shadow-[0_18px_40px_-18px_rgba(0,0,0,0.6)]"
      >
        {options.map((o, i) => (
          <li
            key={o.value}
            id={`${id}-${i}`}
            role="option"
            aria-selected={i === selected}
            onPointerMove={() => setActive(i)}
            onPointerDown={(e) => e.preventDefault()}
            onClick={() => choose(i)}
            className={`flex cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 text-[14px] ${i === active ? "bg-lavender text-foreground" : "text-muted"} ${
              i === selected ? "font-medium text-accent-ink" : ""
            }`}
          >
            {o.label}
            {i === selected && <CheckIcon aria-hidden className="size-4 shrink-0" />}
          </li>
        ))}
      </ul>
    </div>
  );
}
