import type { RoomKind } from "@/art/room-scene.ts";
import { getMessages, type Locale } from "@/components/i18n";

// Furniture and animals form the room around the page heading, without competing with its text.
export function RoomScene({ kind, className = "", locale = "en" }: { kind: RoomKind; className?: string; locale?: Locale }) {
  const t = getMessages(locale).common.cats;
  const cats = kind === "faq" ? [[162,115]] : kind === "lost" ? [[219,116],[144,142]] : [];
  return (
    <div className={`room-scene pointer-events-none ${className}`}>
      <img src={`/art/room-${kind}.png`} alt="" width="320" height="176" />
      {kind !== "releases" && <canvas aria-hidden data-room-scene={kind} width="320" height="176" />}
      {cats.map(([x,ground],i)=><button key={i} type="button" data-room-cat={i} className="window-cat-hit" aria-label={t.pet}
        style={{left:`${x/3.2}%`,top:`${(ground-34)/1.76}%`,width:"15%",height:"20%",minWidth:44,minHeight:44}}>
        <span className="cat-reply" aria-hidden data-asleep={t.reply} data-awake={t.replyAwake}>{t.reply}</span>
      </button>)}
    </div>
  );
}
