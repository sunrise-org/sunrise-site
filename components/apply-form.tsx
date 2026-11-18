"use client";

import Link from "@/components/link";
import { useEffect, useState, useSyncExternalStore, type FormEvent } from "react";
import { DISCORD_URL, GITHUB_URL } from "@/components/links";
import { api } from "@/components/staff/api";
import { AREA, CARD, Field, INPUT, LINK, PRIMARY, SECONDARY, Status } from "@/components/staff/ui";

type Question = { id: string; label: string; short?: boolean; max: number; required?: boolean };
type Invite = { name?: string; role: string; roleName: string; expiresAt: string | number; questions: Question[] };

const KEY = "apply:token";
const never = () => () => {};

function readToken() {
  try {
    if (window.location.hash.length > 1) {
      sessionStorage.setItem(KEY, window.location.hash.slice(1));
      window.history.replaceState(null, "", "/apply");
    }
    return sessionStorage.getItem(KEY) ?? "";
  } catch {
    return "";
  }
}

function forget() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {}
}

export function ApplyForm() {
  const token = useSyncExternalStore(never, readToken, () => null);
  const [invite, setInvite] = useState<Invite | null>(null);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    if (!token) return;
    api<Invite>("POST", "apply/peek", { token }).then(setInvite, (e: Error) => {
      forget();
      setError(e.message);
    });
  }, [token]);

  useEffect(() => {
    if (invite) document.title = `Apply for ${invite.roleName} · Sunrise`;
  }, [invite]);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!invite || !token) return;
    const form = e.currentTarget;
    const answers = Object.fromEntries(invite.questions.map((q) => [q.id, (form.elements.namedItem(q.id) as HTMLInputElement | HTMLTextAreaElement).value]));
    setBusy(true);
    setStatus("Sending…");
    try {
      await api("POST", "apply/submit", { token, answers });
      forget();
      setSent(true);
    } catch (err) {
      setStatus((err as Error).message);
      setBusy(false);
    }
  };

  const title = invite ? `Apply for ${invite.roleName}` : "Apply to help run Sunrise";
  let body;
  if (sent) {
    body = (
      <div className="space-y-6">
        <p className="text-lg leading-relaxed text-muted">
          Sent, thank you. The members who vote on it will read it over the next few days; you get the answer on Discord.
        </p>
        <Link href="/hub" className={SECONDARY}>
          Back to the hub
        </Link>
      </div>
    );
  } else if (token === null || (token && !invite && !error)) {
    body = <p className="text-lg text-muted">Checking your link…</p>;
  } else if (!token) {
    body = (
      <div className="max-w-2xl space-y-6 text-lg leading-relaxed text-white/70">
        <p>
          Applications for Support or Mod don&apos;t open here yet: Sunny, Sunrise&apos;s Discord bot, has no <code className="font-mono text-[#fff0e2]">/apply</code> command
          and sends no application links.
        </p>
        <p>
          Want to help? Tell the Sunrise Team on{" "}
          {DISCORD_URL ? (
            <a href={DISCORD_URL} className={LINK}>
              Sunrise&apos;s Discord
            </a>
          ) : (
            "Sunrise's Discord"
          )}
          , or start with an issue or a pull request on{" "}
          <a href={GITHUB_URL} className={LINK}>
            GitHub
          </a>
          .
        </p>
      </div>
    );
  } else if (error || !invite) {
    body = <p className="max-w-2xl text-lg leading-relaxed text-muted">{error}</p>;
  } else {
    body = (
      <>
        <p className="max-w-2xl text-lg leading-relaxed text-muted">
          {invite.name ? (
            <>
              As <strong className="text-foreground">{invite.name}</strong> on Discord.{" "}
            </>
          ) : null}
          Take your time: the link works once, until{" "}
          {new Date(invite.expiresAt).toLocaleString([], { weekday: "long", hour: "2-digit", minute: "2-digit" })}.
        </p>
        <form onSubmit={submit} className={`${CARD} mt-8 max-w-3xl space-y-5`}>
          {invite.questions.map((q) => (
            <Field key={q.id} label={`${q.label}${q.required ? "" : " (optional)"}`}>
              {q.short ? (
                <input name={q.id} maxLength={q.max} required={q.required} className={INPUT} />
              ) : (
                <textarea name={q.id} rows={5} maxLength={q.max} required={q.required} className={AREA} />
              )}
            </Field>
          ))}
          <p className="text-[13px] leading-relaxed text-muted">
            Only the members who vote on applications for this role and Ludovic read it. Your answers are deleted 90 days after the decision (
            <Link href="/privacy" className={LINK}>
              privacy
            </Link>
            ).
          </p>
          <p className="flex flex-wrap items-center gap-3">
            <button type="submit" disabled={busy} className={PRIMARY}>
              Send my application
            </button>
            <Status text={status} />
          </p>
        </form>
      </>
    );
  }

  return (
    <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-6xl px-6 pt-32 pb-24 sm:pt-36 lg:px-10">
      <p className="text-sm font-medium text-muted">
        Apply <span className="mx-1.5 text-muted">·</span> Support, Mod
      </p>
      <h1 className="mt-3 mb-6 font-display text-[clamp(2rem,5vw,3.25rem)] leading-[1.05] font-semibold tracking-[-0.03em] text-foreground">{title}</h1>
      {body}
    </main>
  );
}
