import { getMessages, type Locale } from "@/components/i18n";

export function CatVisitors({ locale }: { locale: Locale }) {
  const t = getMessages(locale).common.cats;
  return <div id="cat-visitors" data-pet={t.pet} data-pop={t.pop} data-reply={t.replyAwake}>
    <span className="sr-only" role="status" />
  </div>;
}
