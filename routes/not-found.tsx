import Link from "@/components/link";
import { getMessages } from "@/components/i18n";
import { RoomScene } from "@/components/room-scene";

export default function NotFound() {
  const {notFound: t, footer} = getMessages("en");
  return (
    <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-6 pt-32 pb-24 sm:pt-40 lg:px-10">
      <div className="cozy-heading">
        <div>
          <p className="text-sm font-medium text-muted">404</p>
          <h1 className="mt-4 font-display text-[clamp(2.25rem,6vw,4rem)] leading-[1.04] font-semibold tracking-[-0.035em] text-foreground">
            <span className="block">{t.title}</span>
            <span className="text-accent block pb-1">{t.titleAccent}</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted">{t.body}</p>
          <p className="mt-8 flex flex-wrap gap-2">
            <Link href="/" className="sun-button inline-flex h-11 items-center rounded-lg px-5 text-[15px] font-medium text-white">
              {t.home}
            </Link>
            <Link href="/docs" className="inline-flex h-11 items-center rounded-lg bg-lavender px-5 text-[15px] font-medium text-foreground transition-colors hover:bg-sky-surface">
              {t.docs}
            </Link>
            <Link href="/mods" className="inline-flex h-11 items-center rounded-lg bg-lavender px-5 text-[15px] font-medium text-foreground transition-colors hover:bg-sky-surface">
              {t.mods}
            </Link>
          </p>
          <p className="mt-6 max-w-lg text-xs leading-relaxed text-muted">{footer.disclaimer}</p>
        </div>
        <RoomScene kind="lost" />
      </div>
    </main>
  );
}
