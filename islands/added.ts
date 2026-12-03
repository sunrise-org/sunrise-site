// Which islands to start when nodes are added after the first pass: only those inside a <sunrise-slot>, whose HTML a client component re-placed.
export type NodeLike = {
  localName: string;
  closest(selector: string): unknown;
  querySelectorAll(selector: string): Iterable<NodeLike>;
};

export function islandsToStart(node: NodeLike): NodeLike[] {
  if (!node.closest("sunrise-slot")) return [];
  return node.localName === "sunrise-island" ? [node] : [...node.querySelectorAll("sunrise-island")];
}
