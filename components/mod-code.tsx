import type { ReactNode } from "react";
import Link from "@/components/link";
import { getMessages, type Locale } from "@/components/i18n";
import { localePath } from "@/components/i18n-text";

// The hook from the "Add code to your mod" guide (content/docs/mod-code.md), as it is there.
const CODE = `use mod_api::{self, Hooks, PlayerLoggedInEvent, ServerHost, Text};

#[derive(Default)]
struct Mod;

#[mod_api::horizon_mod]
impl Hooks for Mod {
    /// A player joined the server: greet them.
    fn player_logged_in(
        &self,
        host: &mut dyn ServerHost,
        event: &mut PlayerLoggedInEvent<'_>,
    ) {
        let line = format!("sunrise_hello says hello, {}!", event.name);
        if let Some(player) = host.player(event.player) {
            let _ = player.tell(host, Text::literal(line));
        }
    }
}`;

const KEYWORDS = new Set(["use", "struct", "impl", "for", "fn", "let", "if", "mut", "dyn", "self", "Some"]);
const TOKEN = /(\/\/\/[^\n]*|#\[[^\]]*\]|"[^"]*"|'_|\b[A-Za-z_][A-Za-z0-9_]*!?|[^A-Za-z_"#/']+|.)/g;

// A small, fixed highlighter: comments, attributes, strings, keywords, types and macros.
function highlight(code: string): ReactNode[] {
  return [...code.matchAll(TOKEN)].map(([text], i) => {
    const tone = text.startsWith("///")
      ? "text-[#a7978e] italic"
      : text.startsWith("#[")
        ? "text-[#c9a0dc]"
        : text.startsWith('"')
          ? "text-[#a8d08d]"
          : KEYWORDS.has(text)
            ? "text-[#f4b98c]"
            : text.endsWith("!")
              ? "text-[#8fc7e8]"
              : /^[A-Z]/.test(text)
                ? "text-[#ffe39a]"
                : null;
    return tone ? <span key={i} className={tone}>{text}</span> : text;
  });
}

// Home: what a mod looks like, beside the way in.
export function ModCode({ locale }: { locale: Locale }) {
  const t = getMessages(locale).home.modCode;
  return (
    <section id="make-a-mod" aria-labelledby="mod-code-title" className="scroll-mt-14 py-16 sm:py-20">
      <div className="mx-auto grid w-full max-w-6xl items-center gap-10 px-6 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-14 lg:px-10">
        <div className="reveal">
          <p className="text-sm font-medium text-muted">{t.eyebrow}</p>
          <h2 id="mod-code-title" className="mt-5 font-display text-[clamp(2rem,3.6vw,3rem)] leading-[1.08] font-semibold tracking-[-0.03em] text-balance text-foreground">
            <span className="block">{t.title}</span>
            <span className="block text-accent">{t.titleAccent}</span>
          </h2>
          <p className="mt-5 text-[16px] leading-relaxed text-pretty text-muted">{t.lead}</p>
          <ul className="mt-5 space-y-2 text-[15px] text-muted">
            {[t.point1, t.point2, t.point3].map((point) => (
              <li key={point} className="flex gap-2.5">
                <span aria-hidden className="mt-[0.5em] size-1.5 shrink-0 bg-accent/70" />
                {point}
              </li>
            ))}
          </ul>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href={localePath(locale, "/docs/make-a-mod")} className="sun-button soft-press inline-flex h-11 items-center rounded-[10px] px-5 text-[15px] font-medium text-white">
              {t.start}
            </Link>
            <Link href={localePath(locale, "/mods")} className="glass-panel soft-press inline-flex h-11 items-center rounded-[10px] border border-line px-5 text-[15px] font-medium text-foreground">
              {t.browse}
            </Link>
          </div>
        </div>

        <figure className="reveal overflow-hidden rounded-2xl border border-line bg-surface" aria-label={t.caption}>
          <div className="flex items-center gap-2 border-b border-line px-4 py-3 font-mono text-xs text-muted">
            <span className="flex gap-1.5" aria-hidden>
              <span className="size-2.5 rounded-full bg-[#e0458a]/70" />
              <span className="size-2.5 rounded-full bg-[#ffcf5c]/70" />
              <span className="size-2.5 rounded-full bg-[#4cb782]/70" />
            </span>
            <span className="ml-2">sunrise_hello/src/lib.rs</span>
          </div>
          <pre tabIndex={0} className="overflow-x-auto px-4 py-4 font-mono text-[12.5px] leading-[1.7] text-foreground/90"><code>{highlight(CODE)}</code></pre>
          <figcaption className="border-t border-line px-4 py-3 font-mono text-[11px] text-muted">{t.caption}</figcaption>
        </figure>
      </div>
    </section>
  );
}
