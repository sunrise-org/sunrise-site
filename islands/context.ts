import { createContext } from "react";

// True inside a client component's own render, where nested client components are plain components.
export const InIsland = createContext(false);

// The page's path: the prerendered path on the server, location.pathname in the browser.
export const PathContext = createContext("/");

export type SlotNames = string[];

const DATE = "$date";

// Props cross from the prerender to the browser as JSON; React nodes go as slots, Dates as {"$date": iso}.
export function encodeProps(props: Record<string, unknown>, isNode: (v: unknown) => boolean): { json: string; slots: SlotNames } {
  const slots: SlotNames = [];
  const plain: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined) continue;
    if (isNode(value)) slots.push(key);
    else plain[key] = value;
  }
  const json = JSON.stringify({ p: plain, s: slots }, function (this: Record<string, unknown>, key, value) {
    const raw = this[key];
    if (raw instanceof Date) return { [DATE]: raw.toISOString() };
    if (typeof value === "function") throw new Error(`a function can't be passed to a client component (prop ${key})`);
    if (isNode(value) && key !== "") throw new Error(`a React node inside a prop can't be passed to a client component (at ${key}); pass it as a top-level prop`);
    if (value instanceof Map || value instanceof Set) throw new Error(`a Map or Set can't be passed to a client component (prop ${key})`);
    return value;
  });
  return { json, slots };
}

export function decodeProps(json: string): { props: Record<string, unknown>; slots: SlotNames } {
  const { p, s } = JSON.parse(json, (_key, value) =>
    value && typeof value === "object" && !Array.isArray(value) && Object.keys(value).length === 1 && typeof value[DATE] === "string" ? new Date(value[DATE]) : value,
  ) as { p: Record<string, unknown>; s: SlotNames };
  return { props: p, slots: s };
}
