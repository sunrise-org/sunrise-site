"use client";

import { useEffect, useState } from "react";
import { CheckIcon } from "@/components/icons";

function useCopied() {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1800);
    return () => clearTimeout(timer);
  }, [copied]);
  return [copied, setCopied] as const;
}

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function CopyCommand({ command, label, text, copied: done = "Copied" }: { command: string; label: string; text?: string; copied?: string }) {
  const [copied, setCopied] = useCopied();
  return (
    <button
      type="button"
      onClick={async () => setCopied(await copyText(command))}
      aria-label={label}
      className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-lavender px-2.5 text-[13px] font-medium text-muted transition-colors outline-none hover:bg-lavender hover:text-foreground focus-visible:ring-2 focus-visible:ring-accent"
    >
      {copied ? <CheckIcon className="size-3.5 text-emerald-300" /> : null}
      {copied ? done : (text ?? command)}
      <span className="sr-only" aria-live="polite">
        {copied ? `${done} ${command}` : ""}
      </span>
    </button>
  );
}
