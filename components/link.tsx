import type { AnchorHTMLAttributes } from "react";

type LinkProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & { href: string; prefetch?: boolean; scroll?: boolean; replace?: boolean };

// A plain link: every page is a static file, so there is no client-side router to hand the navigation to.
export default function Link({ href, prefetch: _prefetch, scroll: _scroll, replace: _replace, ...rest }: LinkProps) {
  return <a href={href} {...rest} />;
}
