import { getMessages, type Locale } from "@/components/i18n";

// The still and interactive scene share exactly the same framing.
export function WindowScene({ className, locale = "en" }: { className?: string; locale?: Locale }) {
  const t = getMessages(locale).common.cats;
  return (
    <div className={`window-scene pointer-events-none overflow-hidden ${className ?? ""}`}>
      <picture>
        <source media="(max-width: 56rem)" srcSet="/art/window-phone.png" width="240" height="240" />
        <img src="/art/window-desktop.png" alt="" width="384" height="240" />
      </picture>
      <canvas data-window-scene aria-hidden />
      {[0, 1].map((i) => <button key={i} type="button" data-window-cat={i} className="window-cat-hit" aria-label={i === 0 ? t.pet : t.wake}>
        <span className="cat-reply" aria-hidden data-asleep={t.reply} data-awake={t.replyAwake}>{t.reply}</span>
      </button>)}
    </div>
  );
}
