import { useContext } from "react";
import { PathContext } from "@/islands/context";

export function usePathname(): string {
  return useContext(PathContext);
}

// Pages are static files, so every navigation is a full page load.
export function useRouter() {
  return {
    push: (href: string) => window.location.assign(href),
    replace: (href: string) => window.location.replace(href),
    back: () => window.history.back(),
    refresh: () => window.location.reload(),
    prefetch: () => undefined,
  };
}

export class NotFound extends Error {
  constructor() {
    super("not found");
  }
}

export function notFound(): never {
  throw new NotFound();
}
