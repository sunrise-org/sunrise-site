"use client";

import Image from "@/components/image";
import Link from "@/components/link";
import { useEffect, useState } from "react";
import { ExternalLinkIcon, GitHubIcon } from "@/components/icons";

type Me = { login: string; csrf: string };

const LOGIN = "/api/mods/auth/login?back=/mods/account";
const TILE = "rounded-2xl border border-line/70 bg-surface/92 p-5 backdrop-blur-md sm:p-6";
const BUTTON =
  "inline-flex h-10 items-center gap-2 rounded-lg px-4 text-[14px] font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-accent";

/** The signed-in GitHub account, what the registry keeps about it, and the ways out: sign out, revoke. */
export function ModAccount() {
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  const [closed, setClosed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string>("");

  useEffect(() => {
    fetch("/api/mods/me", { credentials: "same-origin", cache: "no-store" })
      .then(async (r) => {
        if (r.status === 503 || r.status === 502) setClosed(true);
        setMe(r.ok ? ((await r.json()) as Me) : null);
      })
      .catch(() => setMe(null));
  }, []);

  const signOut = async () => {
    setBusy(true);
    const ok = await fetch("/api/mods/auth/logout", { method: "POST", credentials: "same-origin" })
      .then((r) => r.ok)
      .catch(() => false);
    setBusy(false);
    if (!ok) return setDone("Signing out didn't work: try again in a moment.");
    setDone("You're signed out on this browser.");
    setMe(null);
  };

  if (me === undefined) return <p className="mt-8 text-muted">Checking who you are…</p>;

  if (me === null)
    return (
      <div className={`${TILE} mt-8`}>
        {done && <p className="mb-4 rounded-xl bg-success-ink/10 px-4 py-3 text-[14px] text-success-ink">{done}</p>}
        {closed ? (
          <p className="text-[15px] text-muted">Accounts aren&apos;t open right now: the registry&apos;s service isn&apos;t running.</p>
        ) : (
          <>
            <p className="max-w-xl text-[15px] leading-relaxed text-muted">
              Sign in with GitHub to rate mods, submit your own and see their reviews. Sunrise reads only your public profile: your login and account number.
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

  return (
    <div className="mt-8 space-y-4">
      {done && (
        <p role="status" className="rounded-xl bg-danger-ink/10 px-4 py-3 text-[14px] text-danger-ink">
          {done}
        </p>
      )}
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
            Sign out
          </button>
        </div>
      </section>

      <section className={TILE}>
        <h2 className="text-[17px] font-semibold text-foreground">What Sunrise keeps</h2>
        <dl className="mt-3 divide-y divide-line/70 text-[14px]">
          <div className="flex justify-between gap-4 py-2">
            <dt className="text-muted">Your GitHub login and account number</dt>
            <dd className="text-right text-foreground">In your sign-in cookie only, for 12 hours</dd>
          </div>
          <div className="flex justify-between gap-4 py-2">
            <dt className="text-muted">Mods you submitted</dt>
            <dd className="text-right text-foreground">Public pull requests on GitHub, under your name</dd>
          </div>
        </dl>
        <p className="mt-3 text-[13px] text-muted">
          No email, no password, no address. The{" "}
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

function Revoke({ divided = true }: { divided?: boolean }) {
  return (
    <p className={`text-[13px] leading-relaxed text-muted ${divided ? "mt-4 border-t border-line/70 pt-4" : "mt-2"}`}>
      To disconnect Sunrise from GitHub completely, revoke it in{" "}
      <a
        href="https://github.com/settings/applications"
        className="inline-flex items-center gap-1 text-accent-ink underline underline-offset-4 hover:text-foreground"
      >
        GitHub&apos;s settings, Applications
        <ExternalLinkIcon className="size-3" />
      </a>
      . Sunrise then can&apos;t sign you in until you allow it again.
    </p>
  );
}
