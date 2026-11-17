import { Synced } from "@/components/api-gaps-synced";
import { Ext } from "@/components/api-gaps-rich";
import { memberOf } from "@/components/team";
import { GAME_URL } from "@/components/game-repo";
import { SHOWN } from "@/lib/api-gaps/team-prs-parse";
import type { MergedPull, MergedPulls } from "@/lib/api-gaps/merged";

const CARD = "rounded-2xl border border-white/10 bg-white/[0.035]";

function Rows({ pulls }: { pulls: MergedPull[] }) {
  return (
    <ul className={`${CARD} mt-4 divide-y divide-white/10`}>
      {pulls.map((pull) => (
        <li key={pull.number} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 text-sm">
          <Ext href={`${GAME_URL}/pull/${pull.number}`} className="min-w-0 flex-1 font-medium text-white underline decoration-white/30 underline-offset-4 hover:decoration-white">
            #{pull.number} {pull.title}
          </Ext>
          <span className="text-white/65">{memberOf(pull.author)?.name ?? pull.author}</span>
          <span className="text-xs text-white/50">
            <Synced iso={pull.mergedAt} />
          </span>
        </li>
      ))}
    </ul>
  );
}

// The mod API pull requests merged in the last 24 hours, read with the page; a note when GitHub would not answer.
export function MergedTodaySection({ data }: { data: MergedPulls | null }) {
  const heading = (
    <h2 id="merged-today" className="font-display text-[1.6rem] leading-tight font-semibold tracking-[-0.02em] text-white">
      Merged in the last 24 hours
    </h2>
  );
  if (!data) {
    return (
      <section aria-labelledby="merged-today" className="mt-12">
        {heading}
        <p className="mt-2 text-sm text-white/55">GitHub could not be read when this page was built, so the list is missing for now.</p>
      </section>
    );
  }
  const more = data.pulls.slice(SHOWN);
  return (
    <section aria-labelledby="merged-today" className="mt-12">
      {heading}
      <p className="mt-2 text-sm text-white/55">
        Pull requests that change the mod API, its tools or the modding book: {data.pulls.length}, read <Synced iso={data.readAt} />.
      </p>
      {data.pulls.length === 0 ? (
        <p className="mt-3 text-sm text-white/60">None merged in the 24 hours before that.</p>
      ) : (
        <Rows pulls={data.pulls.slice(0, SHOWN)} />
      )}
      {more.length ? (
        <details className={`group mt-4 ${CARD} px-5 py-3`}>
          <summary className="ag-sum text-[15px] font-medium text-white">
            <span aria-hidden className="ag-chev">
              ›
            </span>
            {more.length} more
          </summary>
          <Rows pulls={more} />
        </details>
      ) : null}
    </section>
  );
}
