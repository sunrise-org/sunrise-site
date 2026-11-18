"use client";

import Image from "@/components/image";
import Link from "@/components/link";
import { useEffect, useState } from "react";
import { ExternalLinkIcon, GitHubIcon } from "@/components/icons";
import { REGISTRY } from "@/components/mods-logic";

type Me = { login: string };
// What /api/mods/me answered: the account, signed out (401 only), closed (the registry's service isn't running) or unknown.
type Session = { state: "checking" } | { state: "in"; me: Me } | { state: "out" } | { state: "closed" } | { state: "unknown" };

// The registry sends a sign-in back only to its own pages (/mods, /mods/<id>, /mods/submit) until it moves into Sunny
// with /account on that list; /mods is the nearest, and its rail links back here.
const LOGIN = "/api/mods/auth/login?back=/mods";
const GITHUB_LOGIN = /^(?!-)(?!.*--)[A-Za-z0-9-]{1,39}(?<!-)$/;
const TILE = "rounded-2xl border border-line/70 bg-surface/92 p-5 backdrop-blur-md sm:p-6";
const BUTTON =
  "inline-flex h-10 items-center gap-2 rounded-lg px-4 text-[14px] font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-accent";

async function readSession(): Promise<Session> {
  try {
    const r = await fetch("/api/mods/me", { credentials: "same-origin", cache: "no-store" });
    if (r.status === 401) return { state: "out" };
    if (r.status === 502 || r.status === 503) return { state: "closed" };
    if (!r.ok) return { state: "unknown" };
    const json = (await r.json()) as { login?: unknown };
    return typeof json?.login === "string" && GITHUB_LOGIN.test(json.login) ? { state: "in", me: { login: json.login } } : { state: "unknown" };
  } catch {
    return { state: "unknown" };
  }
}

/** The signed-in GitHub account, what the registry keeps about it, and the ways out: sign out, revoke. */
export function ModAccount() {
  const [session, setSession] = useState<Session>({ state: "checking" });
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    readSession().then(setSession);
  }, []);
  const check = () => {
    setSession({ state: "checking" });
    readSession().then(setSession);
  };

  // Signed out only once the registry says so: after a logout that didn't answer clearly, /me must answer 401.
  const signOut = async () => {
    setBusy(true);
    setNote(null);
    const ok = await fetch("/api/mods/auth/logout", { method: "POST", credentials: "same-origin" })
      .then((r) => r.ok)
      .catch(() => false);
    const after = await readSession();
    setBusy(false);
    if (after.state === "out") {
      setSession(after);
      setNote({ ok: true, text: "You're signed out on this browser." });
    } else setNote({ ok: false, text: ok ? "Sunrise couldn't confirm you're signed out: try again." : "Signing out didn't work: try again in a moment." });
  };

  if (session.state === "checking") return <p className="mt-8 text-muted">Checking who you are…</p>;

  if (session.state === "unknown")
    return (
      <div className={`${TILE} mt-8`}>
        <p className="text-[15px] text-muted">Sunrise couldn&apos;t check your account just now. You may still be signed in.</p>
        <button type="button" onClick={check} className={`${BUTTON} mt-4 bg-lavender text-foreground hover:bg-sky-surface`}>
          Try again
        </button>
      </div>
    );

  if (session.state !== "in")
    return (
      <div className={`${TILE} mt-8`}>
        <Note note={note} />
        {session.state === "closed" ? (
          <>
            <p className="text-[15px] text-muted">Accounts aren&apos;t open right now: the registry&apos;s service isn&apos;t running.</p>
            <button type="button" onClick={check} className={`${BUTTON} mt-4 bg-lavender text-foreground hover:bg-sky-surface`}>
              Try again
            </button>
          </>
        ) : (
          <>
            <p className="max-w-xl text-[15px] leading-relaxed text-muted">
              Sign in with GitHub to rate mods and submit your own. Sunrise reads only your public profile: your login and account number.
            </p>
            <a href={LOGIN} className={`${BUTTON} mt-5 bg-brand text-white hover:bg-brand-hover`}>
              <GitHubIcon className="size-4" />
              Sign in with GitHub
            </a>
          </>
        )}
        <Revoke />
      </div>
    );

  const { me } = session;
  return (
    <div className="mt-8 space-y-4">
      <Note note={note} />
      <section className={`${TILE} flex flex-wrap items-center gap-5`}>
        <Image
          src={`https://avatars.githubusercontent.com/${me.login}?size=128`}
          alt=""
          width={80}
          height={80}
          unoptimized
          className="size-20 rounded-2xl bg-lavender ring-4 ring-background"
        />
        <div className="min-w-0 flex-1">
          <p className="text-[13px] text-muted">Signed in with GitHub</p>
          <h2 className="truncate text-[24px] font-semibold text-foreground">@{me.login}</h2>
          <a href={`https://github.com/${me.login}`} className="mt-1 inline-flex items-center gap-1.5 text-[13px] text-accent-ink hover:text-foreground">
            Your GitHub profile
            <ExternalLinkIcon className="size-3" />
          </a>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/mods/mine" className={`${BUTTON} bg-lavender text-foreground hover:bg-sky-surface`}>
            Your mods
          </Link>
          <button type="button" onClick={signOut} disabled={busy} className={`${BUTTON} bg-lavender text-foreground hover:bg-sky-surface disabled:opacity-60`}>
            {busy ? "Signing out…" : "Sign out"}
          </button>
        </div>
      </section>

      <section className={TILE}>
        <h2 className="text-[17px] font-semibold text-foreground">What Sunrise keeps</h2>
        <dl className="mt-3 divide-y divide-line/70 text-[14px]">
          <Kept k="Your session">Your GitHub login and account number, in a signed cookie on this browser. It ends after 12 hours or when you sign out.</Kept>
          <Kept k="Mods you submit">
            When you create a project, your login and account number go into its registry entry as its owner. Each submission opens a public pull request on
            GitHub; the registry opens it and credits you as the submitter.
          </Kept>
          <Kept k="Ratings">Each rating is stored with your account number, so you can change it later.</Kept>
          <Kept k="Your avatar">Loaded from GitHub through playsunrise.net, which keeps a cached copy of the image.</Kept>
        </dl>
        <p className="mt-3 text-[13px] text-muted">
          No email and no password. The{" "}
          <Link href="/privacy" className="text-accent-ink underline underline-offset-4 hover:text-foreground">
            privacy policy
          </Link>{" "}
          says the rest.
        </p>
      </section>

      <section className={TILE}>
        <h2 className="text-[17px] font-semibold text-foreground">Disconnect</h2>
        <Revoke divided={false} />
      </section>
    </div>
  );
}

function Note({ note }: { note: { ok: boolean; text: string } | null }) {
  if (!note) return null;
  return (
    <p role="status" className={`mb-4 rounded-xl px-4 py-3 text-[14px] ${note.ok ? "bg-success-ink/10 text-success-ink" : "bg-danger-ink/10 text-danger-ink"}`}>
      {note.text}
    </p>
  );
}

function Kept({ k, children }: { k: string; children: string }) {
  return (
    <div className="grid gap-1 py-2.5 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-4">
      <dt className="text-muted">{k}</dt>
      <dd className="text-foreground">{children}</dd>
    </div>
  );
}

function Revoke({ divided = true }: { divided?: boolean }) {
  return (
    <p className={`text-[13px] leading-relaxed text-muted ${divided ? "mt-4 border-t border-line/70 pt-4" : "mt-2"}`}>
      Revoking Sunrise in{" "}
      <a
        href="https://github.com/settings/applications"
        className="inline-flex items-center gap-1 text-accent-ink underline underline-offset-4 hover:text-foreground"
      >
        GitHub&apos;s settings, Applications
        <ExternalLinkIcon className="size-3" />
      </a>{" "}
      stops it from signing you in again. It doesn&apos;t sign this browser out (Sign out does) and doesn&apos;t remove your submissions or ratings: for those,{" "}
      <a href={`${REGISTRY}/issues/new`} className="text-accent-ink underline underline-offset-4 hover:text-foreground">
        ask in the registry
      </a>
      .
    </p>
  );
}
