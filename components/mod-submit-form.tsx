"use client";

import { useEffect, useState, type FormEvent } from "react";
import type { Messages } from "@/components/i18n";
import { AREA, CARD, Field, GHOST_SM, INPUT, LINK, PRIMARY } from "@/components/staff/ui";

const API = "/api/mods";
const PULLS = "https://github.com/sunrise-org/sunrise-mods/pull/";

type Me = { login: string; csrf: string };
type Registration = { number: number; state: "open" | "closed" | "merged" };
type Text = Messages["modRegistration"];

export function ModSubmitForm({ t }: { t: Text }) {
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const [registration, setRegistration] = useState<Registration | null>(null);

  useEffect(() => {
    const abort = new AbortController();
    const options = { credentials: "same-origin", cache: "no-store", signal: abort.signal } as const;
    const query = new URLSearchParams(window.location.search);
    const report = query.get("problem");
    fetch(`${API}/me`, options).then(async (r) => {
      if (report) setProblem(report);
      if (r.status === 401) return setMe(null);
      if (!r.ok) throw new Error("session");
      const account = (await r.json()) as Me;
      setMe(account);
      let number = query.get("registration");
      if (!number && !report) {
        const recent = await fetch(`/api/mod-submissions?login=${encodeURIComponent(account.login)}`, options);
        if (!recent.ok) return;
        const entries = (await recent.json()) as { number: number; registration: boolean }[];
        const last = entries.find((entry) => entry.registration);
        if (last) number = String(last.number);
      }
      if (!number || !/^[1-9]\d*$/.test(number)) return;
      const pull = await fetch(`${API}/register/${number}`, options);
      if (!pull.ok) {
        if (query.has("registration")) setProblem(pull.status === 404 ? "registration_missing" : "github");
        return;
      }
      const result = (await pull.json()) as Pick<Registration, "state">;
      setRegistration({ number: Number(number), state: result.state });
    }).catch(() => {
      if (!abort.signal.aborted) {
        setMe((account) => account ?? null);
        setProblem("github");
      }
    });
    return () => abort.abort();
  }, []);

  async function register(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!me || busy) return;
    const fields = new FormData(e.currentTarget);
    setBusy(true);
    setProblem("");
    try {
      const response = await fetch(`${API}/register`, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": me.csrf },
        body: JSON.stringify({
          repository: String(fields.get("repository") ?? ""),
          paths: String(fields.get("paths") ?? "").split(/\r?\n/).map((p) => p.trim()).filter(Boolean),
        }),
      });
      const result = (await response.json()) as { problem?: string; authorize?: string };
      if (!response.ok) {
        setProblem(result.problem ?? "github");
      } else if (result.authorize) {
        const auth = new URL(result.authorize);
        if (auth.origin !== "https://github.com" || auth.pathname !== "/login/oauth/authorize") throw new Error("authorize");
        window.location.assign(auth.href);
        return;
      }
    } catch {
      setProblem("github");
    }
    setBusy(false);
  }

  async function signOut() {
    try {
      const response = await fetch(`${API}/auth/logout`, { method: "POST", credentials: "same-origin" });
      if (!response.ok) throw new Error("sign out");
      setRegistration(null);
      setProblem("");
      setMe(null);
    } catch {
      setProblem("github");
    }
  }

  const error = problem && (Object.hasOwn(t.problems, problem) ? t.problems[problem as keyof Text["problems"]] : t.problems.github);
  if (me === undefined) return <p role="status" className="text-sm text-muted">{t.loading}</p>;
  return (
    <section className={`${CARD} space-y-5`} aria-label={t.title}>
      {error && <p role="alert" className="rounded-lg bg-[#f07a6a]/10 px-4 py-3 text-sm text-danger-ink">{error}</p>}
      {!me ? (
        <>
          <p className="text-[15px] leading-relaxed text-muted">{t.signInHint}</p>
          <a href={`${API}/auth/login?back=/mods/submit`} className={PRIMARY}>{t.signIn}</a>
        </>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-muted">{t.signedIn} <strong className="text-foreground">{me.login}</strong></p>
            <button className={GHOST_SM} type="button" onClick={() => void signOut()}>{t.signOut}</button>
          </div>
          {registration && (
            <div role="status" className="rounded-lg border border-line bg-lavender px-4 py-3">
              <p className="text-[15px] font-semibold text-foreground">{t.states[registration.state]}</p>
              {registration.state === "open" && <p className="mt-1 text-sm text-muted">{t.reviewHint}</p>}
              <a className={`${LINK} mt-2 inline-block text-sm`} href={`${PULLS}${registration.number}`}>{t.pullRequest} #{registration.number}</a>
            </div>
          )}
          <form onSubmit={register} className="space-y-5">
            <Field label={t.repository}>
              <input className={INPUT} name="repository" inputMode="url" type="text" placeholder="https://github.com/owner/repository" required />
            </Field>
            <Field label={t.paths}>
              <textarea name="paths" className={AREA} rows={2} aria-describedby="registration-path-hint" />
              <span id="registration-path-hint" className="mt-1.5 block text-[13px] text-muted">{t.pathsHint}</span>
            </Field>
            <div>
              <button type="submit" className={PRIMARY} disabled={busy}>{busy ? t.authorizing : t.register}</button>
              <p className="mt-2 text-[13px] text-muted">{t.authorizationHint}</p>
            </div>
          </form>
        </>
      )}
    </section>
  );
}
