import { createElement, type ComponentType } from "react";
import { hydrateRoot } from "react-dom/client";
import { decodeProps, InIsland, PathContext } from "./context";

type Loader = () => Promise<ComponentType<Record<string, unknown>>>;
const loaders: Record<string, Loader> = {};
const started = new WeakSet<Element>();

// The slot's server HTML, kept as it is: the client component places it, React never re-renders it.
function slotOf(island: Element, name: string) {
  const slot = [...island.querySelectorAll("sunrise-slot")].find((s) => s.getAttribute("data-s") === name && s.closest("sunrise-island") === island);
  return createElement("sunrise-slot", { "data-s": name, dangerouslySetInnerHTML: { __html: slot?.innerHTML ?? "" }, suppressHydrationWarning: true });
}

function prepare(island: Element) {
  if (started.has(island)) return null;
  started.add(island);
  const id = island.getAttribute("data-c") ?? "";
  const load = loaders[id];
  if (!load) {
    console.error(`No client component ${id}`);
    return null;
  }
  const { props, slots } = decodeProps(island.getAttribute("data-p") ?? "{}");
  for (const name of slots) props[name] = slotOf(island, name);
  return async () => {
    const Component = await load();
    const tree = createElement(PathContext.Provider, { value: location.pathname }, createElement(InIsland.Provider, { value: true }, createElement(Component, props)));
    hydrateRoot(island, tree, { identifierPrefix: island.getAttribute("data-i") ?? "" });
  };
}

function hydrateAll(found: Iterable<Element>) {
  const jobs = [...found].map(prepare).filter((job) => job !== null);
  for (const job of jobs) void job();
}

// The page's entry (islands/site.ts or islands/perf.ts) hands over its registry, then the page's islands start.
export function start(registry: Record<string, Loader>) {
  Object.assign(loaders, registry);
  hydrateAll(document.querySelectorAll("sunrise-island"));
  observe();
}

// A client component that re-places a slot puts fresh server HTML into the page; its islands start then.
const observe = () => new MutationObserver((records) => {
  for (const r of records) {
    for (const node of r.addedNodes) {
      if (!(node instanceof Element)) continue;
      hydrateAll(node.localName === "sunrise-island" ? [node] : node.querySelectorAll("sunrise-island"));
    }
  }
}).observe(document.body, { childList: true, subtree: true });
