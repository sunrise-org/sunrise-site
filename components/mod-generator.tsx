"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { Messages } from "@/components/i18n";
import { CheckIcon, CopyIcon, DownloadIcon } from "@/components/icons";
import { idFromName, modFiles, problem, type ModKind, type Problem } from "@/components/mod-template";
import type { SdkLine } from "@/components/sdk-builds";
import { Field } from "@/components/staff/ui";
import { areaClass, cardClass, inputClass, linkClass, primaryClass } from "@/components/ui-classes";
import { ThemedSelect } from "@/components/themed-select";
import { zip } from "@/components/zip";

type Text = Messages["modGenerator"];

// SPDX identifiers, for the manifest's `license` line. The first is the empty choice.
const LICENSES = ["MIT", "Apache-2.0", "MIT OR Apache-2.0", "BSD-3-Clause", "ISC", "MPL-2.0", "LGPL-3.0-or-later", "GPL-3.0-or-later", "AGPL-3.0-or-later", "CC0-1.0", "Unlicense"];
const INSTALL_DOCS = "/docs/modding/start/install-tool";

function Command({ text, label, copy, copied }: { text: string; label: string; copy: string; copied: string }) {
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!done) return;
    const timer = setTimeout(() => setDone(false), 1800);
    return () => clearTimeout(timer);
  }, [done]);
  return (
    <div className="mt-1.5 flex items-center justify-between gap-3 rounded-lg bg-lavender px-3.5 py-2">
      <code className="min-w-0 truncate font-mono text-[13.5px] text-foreground">{text}</code>
      <button
        type="button"
        aria-label={`${copy}: ${label}`}
        onClick={() => navigator.clipboard.writeText(text).then(() => setDone(true), () => {})}
        className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-accent"
      >
        {done ? <CheckIcon aria-hidden className="size-4" /> : <CopyIcon aria-hidden className="size-4" />}
        <span className="sr-only" aria-live="polite">{done ? copied : ""}</span>
      </button>
    </div>
  );
}

export function ModGenerator({ t, builds }: { t: Text; builds: SdkLine[] | null }) {
  const ids = useId();
  const [name, setName] = useState("");
  const [id, setId] = useState("");
  const [idEdited, setIdEdited] = useState(false);
  const [description, setDescription] = useState("");
  const [authors, setAuthors] = useState("");
  const [license, setLicense] = useState("");
  const [kind, setKind] = useState<ModKind>("content");
  const [sunrise, setSunrise] = useState(builds?.[0]?.builds[0].commit ?? "");
  const [shown, setShown] = useState(false);
  const [made, setMade] = useState<{ id: string; key: string } | null>(null);
  const next = useRef<HTMLHeadingElement>(null);

  // The version is the chosen SDK's own, so the two can't disagree.
  const line = builds?.find((l) => l.builds.some((b) => b.commit === sunrise));
  const game = line?.game;
  const authorList = authors.split(",").map((a) => a.trim()).filter(Boolean);
  const wrong = problem({ id, name, kind, game, sunrise, description, authors: authorList, license });
  // The steps are for the project as last downloaded: any change after that hides them.
  const key = JSON.stringify([name, id, description, authors, license, kind, game, sunrise]);
  const done = made?.key === key ? made.id : null;
  useEffect(() => {
    if (done) next.current?.focus();
  }, [done]);
  const nativeOff = kind === "native" && !builds;
  const options = (line?.builds ?? []).map((b) => ({
    value: b.commit,
    label: `${b.nightly ? `${t.nightly} (${t.nightlyDefault}) · ` : ""}${b.date} · ${b.short}`,
  }));

  function download() {
    setShown(true);
    const bad = !name.trim() ? "name" : wrong === "reserved" ? "id" : wrong;
    if (bad) {
      // The field's error is not on the page until this render ends, so focus once it is.
      setTimeout(() => {
        const field = document.getElementById(`${ids}-${bad}`);
        (field?.querySelector<HTMLElement>("button") ?? field)?.focus();
      });
      return;
    }
    if (nativeOff) return;
    const files = modFiles({ id, name, kind, description: description.trim() || undefined, authors: authorList, license: license || undefined, game, sunrise })
      .map((f) => ({ ...f, path: `${id}/${f.path}` }));
    const url = URL.createObjectURL(new Blob([zip(files)], { type: "application/zip" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${id}.zip`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    setMade({ id, key });
  }

  const complaint = (field: Problem) => {
    if (!shown) return null;
    if (field === "id" && wrong === "reserved") return t.problems.reserved;
    if (field === "description" || field === "authors" || field === "license") return wrong === field ? t.problems.text : null;
    if (field === "reserved") return null;
    return wrong === field || (field === "name" && !name.trim()) ? t.problems[field] : null;
  };
  const problemFor = (field: Problem) => {
    const text = complaint(field);
    return text ? <p id={`${ids}-${field}-error`} role="alert" className="mt-1.5 text-[13px] text-danger-ink">{text}</p> : null;
  };
  // A field's hint and error, linked for screen readers.
  const aria = (field: Problem, hint = true) => ({
    id: `${ids}-${field}`,
    "aria-invalid": !!complaint(field) || undefined,
    "aria-describedby": [hint && `${ids}-${field}-hint`, complaint(field) && `${ids}-${field}-error`].filter(Boolean).join(" ") || undefined,
  });

  return (
    <div className="grid gap-6">
      <form
        className={`${cardClass} grid gap-5`}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          download();
        }}
      >
        <div>
          <Field label={t.name}>
            <input
              className={inputClass}
              value={name}
              {...aria("name")}
              autoComplete="off"
              onChange={(e) => {
                setName(e.target.value);
                if (!idEdited) setId(idFromName(e.target.value));
              }}
            />
          </Field>
          <p id={`${ids}-name-hint`} className="mt-1.5 text-[13px] text-muted">{t.nameHint}</p>
          {problemFor("name")}
        </div>
        <div>
          <Field label={t.id}>
            <input
              className={`${inputClass} font-mono`}
              value={id}
              spellCheck={false}
              autoComplete="off"
              {...aria("id")}
              onChange={(e) => {
                setId(e.target.value);
                setIdEdited(e.target.value !== "");
              }}
            />
          </Field>
          <p id={`${ids}-id-hint`} className="mt-1.5 text-[13px] text-muted">{t.idHint}</p>
          {problemFor("id")}
        </div>
        <div>
          <Field label={t.descriptionLabel}>
            <textarea className={areaClass} rows={2} value={description} {...aria("description")} onChange={(e) => setDescription(e.target.value)} />
          </Field>
          <p id={`${ids}-description-hint`} className="mt-1.5 text-[13px] text-muted">{t.descriptionHint}</p>
          {problemFor("description")}
        </div>
        <div>
          <Field label={t.authors}>
            <input className={inputClass} value={authors} autoComplete="off" {...aria("authors")} onChange={(e) => setAuthors(e.target.value)} />
          </Field>
          <p id={`${ids}-authors-hint`} className="mt-1.5 text-[13px] text-muted">{t.authorsHint}</p>
          {problemFor("authors")}
        </div>
        <div>
          <span id={`${ids}-license-label`} className="mb-1.5 block text-[13px] font-medium text-muted">{t.license}</span>
          <ThemedSelect
            labelledBy={`${ids}-license-label`}
            invalid={!!complaint("license")}
            describedBy={complaint("license") ? `${ids}-license-error` : undefined}
            value={license}
            onChange={setLicense}
            options={[{ value: "", label: t.licenseNone }, ...LICENSES.map((l) => ({ value: l, label: l }))]}
          />
          {problemFor("license")}
        </div>
        <fieldset>
          <legend className="mb-1.5 text-[13px] font-medium text-muted">{t.kind}</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {(["content", "native"] as const).map((k) => (
              <label
                key={k}
                className="flex cursor-pointer gap-3 rounded-xl bg-lavender p-4 transition-colors hover:bg-sky-surface has-[:checked]:bg-sky-surface has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent"
              >
                <input type="radio" name="kind" value={k} checked={kind === k} onChange={() => setKind(k)} className="mt-1 accent-[var(--color-accent)]" />
                <span>
                  <span className="block text-[15px] font-medium text-foreground">{t.kinds[k].title}</span>
                  <span className="mt-0.5 block text-[13px] leading-relaxed text-muted">{t.kinds[k].body}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        {kind === "native" && (
          <div className={`grid gap-5 ${builds ? "sm:grid-cols-[10rem_minmax(0,1fr)]" : ""}`}>
            {builds && (
              <div>
                <span id={`${ids}-game`} className="mb-1.5 block text-[13px] font-medium text-muted">{t.game}</span>
                <ThemedSelect
                  labelledBy={`${ids}-game`}
                  value={game ?? ""}
                  onChange={(chosen) => {
                    // The select also reports a choice that changes nothing; that keeps the chosen SDK.
                    if (chosen !== game) setSunrise(builds.find((l) => l.game === chosen)!.builds[0].commit);
                  }}
                  options={builds.map((l) => ({ value: l.game, label: l.game }))}
                />
              </div>
            )}
            <div id={`${ids}-sunrise`}>
              <span id={`${ids}-sdk`} className="mb-1.5 block text-[13px] font-medium text-muted">{t.sdk}</span>
              {builds ? (
                <>
                  <ThemedSelect labelledBy={`${ids}-sdk`} value={sunrise} onChange={setSunrise} options={options} invalid={!!complaint("sunrise")} describedBy={[`${ids}-sdk-hint`, complaint("sunrise") && `${ids}-sunrise-error`].filter(Boolean).join(" ")} />
                  <p id={`${ids}-sdk-hint`} className="mt-1.5 text-[13px] text-muted">{t.sdkHint}</p>
                </>
              ) : (
                <p className="text-[13px] leading-relaxed text-muted">{t.sdkUnavailable}</p>
              )}
              {problemFor("sunrise")}
            </div>
          </div>
        )}
        <div>
          <button type="submit" className={primaryClass} disabled={nativeOff}>
            <DownloadIcon aria-hidden className="size-4" />
            {t.download}
          </button>
        </div>
      </form>

      {done && (
        <section aria-labelledby={`${ids}-next`} className={cardClass}>
          <h2 id={`${ids}-next`} ref={next} tabIndex={-1} className="font-display text-xl font-semibold tracking-[-0.02em] text-foreground">{t.next.title}</h2>
          <p className="mt-2 text-[15px] leading-relaxed text-muted">{t.next.downloaded.replace("{file}", `${done}.zip`)}</p>
          <ol className="mt-4 grid gap-4 text-[15px] leading-relaxed text-muted">
            <li>
              {t.next.install}{" "}
              <a href={INSTALL_DOCS} className={linkClass}>{t.next.installLink}</a>
            </li>
            {([["enter", `cd ${done}`], ["check", "cargo sunrise-mod check"], ["build", "cargo sunrise-mod build"], ["run", "cargo sunrise-mod run"]] as const).map(([step, command]) => (
              <li key={step}>
                {t.next[step]}
                <Command text={command} label={command} copy={t.next.copy} copied={t.next.copied} />
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
