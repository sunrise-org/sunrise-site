"use client";

import { useEffect, useState, type ReactNode } from "react";
import { readRevoked, revocationOf, type Revocation } from "@/components/mods-logic";

// A built page can outlive a takedown: every download link asks the live index (through the site service) once per page.
let live: Promise<Revocation[]> | null = null;
function liveRevoked() {
  live ??= fetch("/api/registry/index.json")
    .then((r) => (r.ok ? r.json() : null))
    .then((index) => readRevoked(index?.revoked))
    .catch(() => []);
  return live;
}

/** The takedown of this file, once the live index says; null while it is checked or when there is none. */
export function useTakedown(id: string, sha256: string) {
  const [takedown, setTakedown] = useState<Revocation | null>(null);
  useEffect(() => {
    let on = true;
    liveRevoked().then((revoked) => on && setTakedown(revocationOf(revoked, id, sha256) ?? null));
    return () => {
      on = false;
    };
  }, [id, sha256]);
  return takedown;
}

/** A link to a registry file that turns into "Taken down" when the live index revokes it. */
export function ModFileLink({
  id,
  sha256,
  href,
  className,
  label,
  children,
}: {
  id: string;
  sha256: string;
  href: string;
  className: string;
  label?: string;
  children: ReactNode;
}) {
  const takedown = useTakedown(id, sha256);
  if (takedown)
    return (
      <span className="text-[13px] font-medium text-danger-ink" title={takedown.reason}>
        Taken down
      </span>
    );
  return (
    <a href={href} className={className} aria-label={label}>
      {children}
    </a>
  );
}
