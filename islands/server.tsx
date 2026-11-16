import { createElement, isValidElement, useContext, type ComponentType, type ReactNode } from "react";
import { prerender } from "react-dom/static";
import { encodeProps, InIsland, PathContext } from "./context";

declare module "react" {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace JSX {
    interface IntrinsicElements {
      "sunrise-island": { "data-c": string; "data-i": string; "data-p": string; dangerouslySetInnerHTML: { __html: string } };
      "sunrise-slot": { "data-s": string; children?: ReactNode };
    }
  }
}

export const isNode = (value: unknown): boolean => isValidElement(value) || (Array.isArray(value) && value.some(isNode));

// Each island's useId prefix: the browser hydrates with the same one (data-i).
const nextPrefix = (() => {
  let islands = 0;
  return () => `i${(islands += 1)}-`;
})();

export async function renderTree(node: ReactNode, identifierPrefix?: string): Promise<string> {
  // Infinity keeps every Suspense boundary inline: React outlines large ones behind inline scripts otherwise.
  const { prelude } = await prerender(node, { progressiveChunkSize: Number.POSITIVE_INFINITY, ...(identifierPrefix ? { identifierPrefix } : {}) });
  return new Response(prelude).text();
}

type RootProps = { id: string; Component: ComponentType<Record<string, unknown>>; props: Record<string, unknown>; path: string };

// A client component outside any other: its own prerendered root, which islands/client.tsx hydrates with the same props.
async function IslandRoot({ id, Component, props, path }: RootProps) {
  const prefix = nextPrefix();
  const { json, slots } = encodeProps(props, isNode);
  const given = { ...props };
  for (const name of slots) {
    given[name] = (
      <sunrise-slot data-s={name}>
        <InIsland.Provider value={false}>{props[name] as ReactNode}</InIsland.Provider>
      </sunrise-slot>
    );
  }
  const html = await renderTree(
    <PathContext.Provider value={path}>
      <InIsland.Provider value={true}>{createElement(Component, given)}</InIsland.Provider>
    </PathContext.Provider>,
    prefix,
  );
  return <sunrise-island data-c={id} data-i={prefix} data-p={json} dangerouslySetInnerHTML={{ __html: html }} />;
}

export function island<P extends object>(id: string, Component: ComponentType<P>): ComponentType<P> {
  function Island(props: P) {
    const inside = useContext(InIsland);
    const path = useContext(PathContext);
    if (inside) return createElement(Component, props);
    return createElement(IslandRoot, { id, Component: Component as ComponentType<Record<string, unknown>>, props: props as Record<string, unknown>, path });
  }
  Island.displayName = `Island(${id})`;
  return Island;
}
