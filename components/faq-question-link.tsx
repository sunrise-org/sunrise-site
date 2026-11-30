"use client";

import { useEffect, useRef, useState } from "react";
import { CheckIcon, LinkIcon } from "@/components/icons";

type CopyState = { status: "copied" } | { status: "manual"; url: string };

export function FaqQuestionLink({ href, label, copied, manual }: {
  href: string;
  label: string;
  copied: string;
  manual: string;
}) {
  const [state, setState] = useState<CopyState | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const manualInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (state?.status === "manual") {
      manualInput.current?.focus();
      return;
    }
    if (state?.status !== "copied") return;
    const timer = window.setTimeout(() => setState(null), 1800);
    return () => window.clearTimeout(timer);
  }, [state]);

  async function copyLink() {
    const url = new URL(href, window.location.origin).href;
    try {
      await navigator.clipboard.writeText(url);
      setState({ status: "copied" });
    } catch {
      setState({ status: "manual", url });
    }
  }

  const Icon = state?.status === "copied" ? CheckIcon : LinkIcon;
  return (
    <>
      <div className="relative shrink-0">
        <button
          ref={button}
          type="button"
          aria-label={label}
          title={label}
          onClick={copyLink}
          className="inline-flex size-9 items-center justify-center border border-line bg-background text-accent-ink transition-colors hover:border-accent-ink hover:bg-sky-surface focus-visible:outline-2"
        >
          <Icon className="size-4" aria-hidden />
        </button>
        <span role="status" className="pointer-events-none absolute end-0 top-full z-10 mt-1 w-max text-xs font-medium text-accent-ink">
          {state?.status === "copied" && <span className="inline-block border border-line bg-background px-2 py-1">{copied}</span>}
        </span>
      </div>
      {state?.status === "manual" && (
        <label className="col-span-full block border border-line bg-surface p-2 text-xs text-foreground">
          {manual}
          <input
            ref={manualInput}
            readOnly
            value={state.url}
            onFocus={(event) => event.currentTarget.select()}
            onKeyDown={(event) => {
              if (event.key !== "Escape") return;
              setState(null);
              button.current?.focus();
            }}
            className="mt-1 block w-full border border-line bg-background px-1 py-1"
          />
        </label>
      )}
    </>
  );
}
