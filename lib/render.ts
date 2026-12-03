import { createElement, type ReactNode } from "react";
import { PathContext } from "@/islands/context";
import { renderTree } from "@/islands/server";
import { SiteBody } from "@/components/site-shell";
import type { Locale } from "@/components/i18n";

// The path the browser shows for a page: Astro's file output names it /docs/install.html, the address bar /docs/install.
const browserPath = (path: string) => path.replace(/\.html$/, "").replace(/\/index$/, "/").replace(/(.)\/$/, "$1") || "/";

// A page's <body> content: the site's header and footer around the page, prerendered once all its data has loaded.
export function renderPage(page: ReactNode, path: string, locale: Locale = "en"): Promise<string> {
  return renderTree(createElement(PathContext.Provider, { value: browserPath(path) }, createElement(SiteBody, { locale, children: page })));
}
