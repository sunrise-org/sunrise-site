// The About section's picture: a differential harness feeding each subsystem the same input in vanilla and in Sunrise.
// It is a still illustration, not live data.
const ROWS: [string, string][] = [
  ["worldgen::noise", "3fa91c"],
  ["worldgen::carvers", "b7e204"],
  ["chunk::palette", "51d0ae"],
  ["light::sky", "e8034f"],
  ["net::protocol", "9c27d1"],
  ["entity::physics", "06b58e"],
  ["block::ticking", "d41f6a"],
  ["save::region", "7a90c3"],
];

export function HarnessPanel({ caption }: { caption: string }) {
  return (
    <figure className="flex flex-col overflow-hidden rounded-2xl border border-line bg-surface" aria-label={caption}>
      <div className="flex items-center gap-2 border-b border-line px-4 py-3 font-mono text-xs text-muted">
        <span className="text-[#4cb782]">$</span> cargo test --test differential
      </div>
      <div className="grid grid-cols-[1fr_auto_auto] gap-x-4 px-4 pt-3 pb-1 font-mono text-[10.5px] tracking-wider text-muted/80 uppercase">
        <span>subsystem</span>
        <span>vanilla · sunrise</span>
        <span />
      </div>
      <ul aria-hidden className="flex-1 pb-2 font-mono text-[12px]">
        {ROWS.map(([row, h]) => (
          <li key={row} className="grid grid-cols-[1fr_auto_auto] items-center gap-x-4 px-4 py-[7px]">
            <span className="text-foreground">{row}</span>
            <span className="text-muted">
              {h} <span className="text-line">=</span> {h}
            </span>
            <span className="text-[#4cb782]">✓</span>
          </li>
        ))}
      </ul>
      <figcaption className="border-t border-line px-4 py-3 font-mono text-[11px] text-muted">{caption}</figcaption>
    </figure>
  );
}
