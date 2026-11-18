"use client";

import Link from "@/components/link";
import { ThemedSelect } from "@/components/themed-select";
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from "react";
import {
  CategoriesField,
  DescriptionField,
  IconField,
  Problem,
  ScreenshotsField,
  TagsField,
  categoriesProblem,
  descriptionProblem,
  parseTags,
  type Shot,
} from "@/components/mod-page-fields";
import { CATEGORIES, KIND_NAMES, KINDS, type ModProject } from "@/components/mods-logic";
import { AREA, CARD, Field, GHOST_SM, INPUT, LINK, PRIMARY, SECONDARY_SM } from "@/components/staff/ui";
import { smodKind } from "@/components/zip-kind";

const API = "/api/mods";
const REGISTRY = "https://github.com/sunrise-org/sunrise-mods";
const INDEX = "https://sunrise-org.github.io/sunrise-mods/index.json";
const MAX_FILE = 64 << 20;
// Each extension and the kinds it can be; where it can be several, the form reads the file (SNIFF) or asks (ASK).
const EXTENSIONS: Record<string, string[]> = {
  smod: ["mod", "native-mod"],
  spack: ["modpack"],
  sshader: ["shader"],
};
const KIND_OPTIONS: Record<string, string> = {
  mod: "Mod (.smod)",
  "native-mod": "Native mod (.smod with [native])",
  modpack: "Modpack (.spack)",
  shader: "Shader pack (.sshader, Sunrise's own format)",
};
const SNIFF: Record<string, (file: Blob) => Promise<string | null>> = { smod: smodKind };
const ASK: Record<string, string> = {
  smod: "Which kind of .smod is it? Pick Native mod if its sunrise-mod.toml has a [native] table, Mod if not.",
};

/** A project the registry lists: a submission with its id adds a version to it. */
export type KnownProject = { id: string; kind: string; name: string; icon: string };

type Me = { login: string; csrf: string };
type Result = { ok: true; url: string } | { ok: false; message: string } | { pending: true };
type Problems = Partial<Record<"file" | "kind" | "description" | "categories" | "tags" | "icon" | "shots", string>>;
// Suggestions only: the registry takes any SPDX expression.
const LICENCES = [
  "MIT",
  "Apache-2.0",
  "MIT OR Apache-2.0",
  "MPL-2.0",
  "GPL-3.0-only",
  "GPL-3.0-or-later",
  "LGPL-3.0-only",
  "AGPL-3.0-only",
  "BSD-2-Clause",
  "BSD-3-Clause",
  "ISC",
  "Unlicense",
  "CC0-1.0",
  "CC-BY-4.0",
  "CC-BY-SA-4.0",
  "CC-BY-NC-4.0",
  "CC-BY-NC-SA-4.0",
];
// The part after the last dot ("" without one), looked up only among EXTENSIONS' own keys (never "constructor").
const extension = (name: string) => (name.includes(".") ? (name.split(".").pop()?.toLowerCase() ?? "") : "");
const kindsOf = (name: string): string[] | undefined => (Object.hasOwn(EXTENSIONS, extension(name)) ? EXTENSIONS[extension(name)] : undefined);

function Hint({ children }: { children: ReactNode }) {
  return <span className="mt-1.5 block text-[13px] leading-relaxed text-muted">{children}</span>;
}

const code = "font-mono text-foreground";

export function ModSubmitForm({ known }: { known: KnownProject[] }) {
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  const [closed, setClosed] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const [kind, setKind] = useState("mod");
  const [id, setId] = useState("");
  const [kindNote, setKindNote] = useState("");
  const [description, setDescription] = useState("");
  const [categories, setCategories] = useState<string[]>([]);
  const [tags, setTags] = useState("");
  const [icon, setIcon] = useState<File | null>(null);
  const [shots, setShots] = useState<Shot[]>([]);
  const [problems, setProblems] = useState<Problems>({});
  const [filled, setFilled] = useState("");
  const existing = known.find((p) => p.id === id.trim());

  const pickKind = (k: string) => {
    setKind(k);
    setCategories((c) => c.filter((x) => CATEGORIES[k]?.includes(x)));
    setProblems((p) => ({ ...p, kind: undefined, categories: undefined }));
  };

  // Fills the page fields from the project's current page, so a new version doesn't replace them with blanks.
  const fillFromPage = async () => {
    setFilled("Loading its page…");
    try {
      const index = (await (await fetch(INDEX, { cache: "no-store" })).json()) as { projects?: ModProject[] };
      const p = index.projects?.find((x) => x.id === existing?.id);
      if (!p) return setFilled("Its page couldn't be found in the registry's index.");
      const set = (name: string, value?: string) => {
        const c = control(name);
        if (c) c.value = value ?? "";
      };
      set("name", p.name);
      set("summary", p.summary);
      set("authors", (p.authors ?? []).join(", "));
      set("license", p.license);
      set("source", p.source);
      pickKind(p.kind);
      setDescription(p.description ?? "");
      setCategories((p.categories ?? []).filter((c) => CATEGORIES[p.kind]?.includes(c)));
      setTags((p.tags ?? []).join(", "));
      setFilled(`Filled in from ${p.name}'s page: change what you want.`);
    } catch {
      setFilled("The registry's index didn't answer: fill the fields in by hand.");
    }
  };

  useEffect(() => {
    fetch(`${API}/me`, { credentials: "same-origin", cache: "no-store" })
      .then(async (r) => {
        if (r.status === 401) return setMe(null);
        if (!r.ok) throw new Error(String(r.status));
        const data = (await r.json()) as Me;
        if (typeof data.login !== "string") throw new Error("bad answer");
        setMe(data);
        // `/mods/submit?id=<id>` ("Submit an update" on Your mods): the listed project's id, so the form says it is
        // listed and offers to fill its page in.
        const want = new URLSearchParams(window.location.search).get("id") ?? "";
        if (known.some((p) => p.id === want)) setId(want);
      })
      .catch(() => setClosed(true));
  }, [known]);

  const signOut = async () => {
    await fetch(`${API}/auth/logout`, { method: "POST", credentials: "same-origin" }).catch(() => {});
    setMe(null);
  };

  const control = (name: string) => form.current?.elements.namedItem(name) as HTMLInputElement | HTMLSelectElement | null;

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    const name = picked?.name ?? "";
    const kinds = kindsOf(name);
    setProblems((p) => ({ ...p, file: undefined, kind: undefined }));
    setKindNote("");
    if (!picked) return;
    // Said as soon as it is picked, not at submit: the same checks submit makes, before the name fills anything in.
    if (!kinds) return setProblems((p) => ({ ...p, file: `${name} isn't a .smod, .spack or .sshader, so the registry can't list it.` }));
    if (picked.size > MAX_FILE) return setProblems((p) => ({ ...p, file: `${name} is over 64 MB, the registry's limit.` }));
    const m = name.match(/^([a-z0-9_]{1,64})-([A-Za-z0-9][A-Za-z0-9._-]*)\.(smod|spack|sshader)$/);
    if (m) {
      const version = control("version");
      if (!id) setId(m[1]);
      if (version && !version.value) version.value = m[2];
    }
    if (kinds.length === 1) return pickKind(kinds[0]);
    const sniffed = await SNIFF[extension(name)](picked);
    // Another file was picked while this one was read: its answer no longer applies.
    if (e.target.files?.[0] !== picked) return;
    if (sniffed) {
      pickKind(sniffed);
      setKindNote(`It reads as a ${KIND_NAMES[sniffed].toLowerCase()}: the kind is set to that. Change it if that's wrong.`);
    } else {
      if (!kinds.includes(kind)) setKind("");
      setKindNote(ASK[extension(name)]);
    }
  };

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!me) return;
    const f = e.currentTarget;
    const v = (name: string) => ((f.elements.namedItem(name) as HTMLInputElement | null)?.value ?? "").trim();
    const picked = (f.elements.namedItem("file") as HTMLInputElement).files?.[0];
    const sig = (f.elements.namedItem("signature") as HTMLInputElement).files?.[0];
    const found: Problems = {};
    const kinds = picked ? kindsOf(picked.name) : undefined;
    if (!picked) found.file = "Pick the file to submit.";
    else if (!kinds) found.file = `${picked.name} isn't a .smod, .spack or .sshader.`;
    else if (picked.size > MAX_FILE) found.file = `${picked.name} is over 64 MB, the registry's limit.`;
    else if (!kinds.includes(kind))
      found.kind = ASK[extension(picked.name)] ?? `A .${extension(picked.name)} is a ${KIND_NAMES[kinds[0]].toLowerCase()}: pick that kind.`;
    found.description = descriptionProblem(description);
    found.categories = categoriesProblem(categories);
    const parsed = parseTags(tags);
    found.tags = parsed.problem;
    if (problems.icon) found.icon = problems.icon;
    else if (!icon && !existing) found.icon = "Upload an icon: a square PNG, 64 to 1024 pixels, at most 256 KiB.";
    if (Object.values(found).some(Boolean)) {
      setProblems(found);
      setResult({ ok: false, message: "Some fields need a change: they are marked above." });
      requestAnimationFrame(() => form.current?.querySelector("[data-problem]")?.scrollIntoView({ block: "center", behavior: "smooth" }));
      return;
    }
    setProblems({});
    if (sig && !sig.name.toLowerCase().endsWith(".minisig")) return setResult({ ok: false, message: `${sig.name} isn't a .minisig signature.` });
    if (!picked) return;
    const again = (name: string) =>
      `Your browser can't read ${name} any more: it changed, moved or is open in another program since you picked it (a new build?). Pick it again, then submit.`;
    let bytes: ArrayBuffer;
    let signature = "";
    const images: [string, File, ArrayBuffer][] = [];
    try {
      bytes = await picked.arrayBuffer();
    } catch {
      return setResult({ ok: false, message: again(picked.name) });
    }
    for (const [part, image] of [...(icon ? [["icon", icon] as const] : []), ...shots.flatMap((s) => (s.file ? [["screenshot", s.file] as const] : []))]) {
      try {
        images.push([part, image, await image.arrayBuffer()]);
      } catch {
        return setResult({ ok: false, message: again(image.name) });
      }
    }
    if (sig) {
      try {
        signature = await sig.text();
      } catch {
        return setResult({ ok: false, message: again(sig.name) });
      }
    }
    const optional = (s: string) => s || undefined;
    const entry = {
      id: id.trim(),
      kind,
      name: v("name"),
      summary: v("summary"),
      description,
      authors: v("authors")
        .split(",")
        .map((a) => a.trim())
        .filter(Boolean),
      license: v("license"),
      source: v("source"),
      categories,
      tags: parsed.tags,
      key: optional(v("key")),
      signature: optional(signature.trim()),
      version: v("version"),
      game: v("game"),
      changelog: (f.elements.namedItem("changelog") as HTMLTextAreaElement).value,
      // The rights confirmation below (required): the registry records it from step (2), as the DCO doesn't cover the file.
      own_work: true,
    };
    const body = new FormData();
    body.append("entry", JSON.stringify(entry));
    for (const [part, image, data] of images) body.append(part, new Blob([data], { type: image.type }), image.name);
    body.append("file", new Blob([bytes], { type: picked.type }), picked.name);
    setBusy(true);
    setResult({ pending: true });
    try {
      const r = await fetch(`${API}/submit`, { method: "POST", body, credentials: "same-origin", headers: { "X-CSRF-Token": me.csrf } });
      const json = (await r.json().catch(() => ({}))) as { pull_request?: string; error?: string };
      if (r.ok && /^https:\/\/github\.com\/[^\s"'<>]+$/.test(json.pull_request ?? "")) {
        setResult({ ok: true, url: json.pull_request! });
        f.reset();
        setId("");
        setDescription("");
        setCategories([]);
        setTags("");
        setIcon(null);
        setShots([]);
        setKindNote("");
        setFilled("");
      } else {
        setResult({ ok: false, message: json.error || `The service answered ${r.status}.` });
      }
    } catch {
      setResult({ ok: false, message: "The service didn't answer: check your connection, then try again in a minute." });
    } finally {
      setBusy(false);
    }
  };

  let auth: ReactNode;
  if (closed) {
    auth = (
      <p className="text-[15px] text-muted">
        The form isn&apos;t open right now. You can{" "}
        <a href={REGISTRY} className={LINK}>
          open a pull request by hand
        </a>
        .
      </p>
    );
  } else if (me === undefined) {
    auth = <p className="text-sm text-muted">Checking whether you are signed in…</p>;
  } else if (me === null) {
    auth = (
      <div className="space-y-3">
        <p className="text-[15px] text-muted">Sign in to submit: reviewers and updates go through your GitHub account.</p>
        <a href={`${API}/auth/login?back=/mods/submit`} className={PRIMARY}>
          Sign in with GitHub
        </a>
        <p className="text-[13px] text-muted">It only reads your public profile: your GitHub name goes on the pull request and in the project&apos;s owners.</p>
      </div>
    );
  } else {
    auth = (
      <p className="flex flex-wrap items-center gap-2 text-[15px] text-muted">
        Signed in as <strong className="text-foreground">{me.login}</strong>.
        <button type="button" onClick={signOut} className={GHOST_SM}>
          Sign out
        </button>
      </p>
    );
  }

  return (
    <div className="space-y-8">
      <div aria-live="polite">{auth}</div>
      {me && !closed && (
        <form ref={form} onSubmit={submit} className="space-y-8">
          <fieldset className={`${CARD} space-y-4`}>
            <legend className="sr-only">The file</legend>
            <h2 className="font-display text-xl font-semibold text-foreground">The file</h2>
            <div>
              <span id="kind-label" className="mb-1.5 block text-[13px] font-medium text-muted">
                Kind
              </span>
              <ThemedSelect
                labelledBy="kind-label"
                value={kind}
                placeholder="Pick the kind"
                options={KINDS.map(([k]) => ({ value: k, label: KIND_OPTIONS[k] }))}
                onChange={pickKind}
                invalid={Boolean(problems.kind)}
              />
              <Problem id="kind-problem" text={problems.kind} />
            </div>
            <Field label="File">
              <input
                name="file"
                type="file"
                // iOS greys out unknown extensions (.smod…) without octet-stream; picking a file checks the extension.
                accept=".smod,.spack,.sshader,application/octet-stream"
                required
                onChange={onFile}
                aria-invalid={Boolean(problems.file)}
                className="block w-full text-sm text-muted file:mr-3 file:h-9 file:rounded-lg file:border-0 file:bg-lavender file:px-3 file:text-sm file:font-medium file:text-foreground hover:file:bg-sky-surface"
              />
              {kindNote && <span className="mt-1.5 block text-[13px] text-muted">{kindNote}</span>}
              <Problem id="file-problem" text={problems.file} />
              <Hint>
                A .smod (a content mod, or a native mod with a <code className={code}>[native]</code> table), a .spack (a modpack) or a .sshader (a shader
                pack). At most 64 MB. Run <code className={code}>cargo sunrise-mod check</code> on a mod first. A .sshader is what{" "}
                <code className={code}>sunrise-shader pack</code> makes (
                <Link href="/docs/api/shaders" className={LINK}>
                  Sunrise&apos;s own format
                </Link>
                ).
              </Hint>
            </Field>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Project id">
                <input
                  name="id"
                  required
                  pattern="[a-z0-9_]{1,64}"
                  placeholder="my_mod"
                  autoComplete="off"
                  value={id}
                  onChange={(e) => {
                    setId(e.target.value);
                    setFilled("");
                  }}
                  className={INPUT}
                />
              </Field>
              <Field label="Version">
                <input name="version" required pattern="[A-Za-z0-9][A-Za-z0-9._\-]{0,63}" placeholder="1.0.0" className={INPUT} />
              </Field>
              <Field label="For Minecraft">
                <input name="game" required defaultValue="26.3" className={INPUT} />
              </Field>
            </div>
            <p className="-mt-1 text-[13px] text-muted">
              Filled in from the file&apos;s name when it can be. It names the project for good: its address is /mods/your_id. A mod&apos;s is the{" "}
              <code className={code}>id</code> in its <code className={code}>sunrise-mod.toml</code>; a pack&apos;s is yours to pick (a-z, 0-9 and _).
            </p>
            {existing && (
              <div className="flex flex-col items-start gap-3 rounded-xl bg-surface/80 px-4 py-3 text-[14px] text-muted sm:flex-row sm:items-center">
                <span className="min-w-0 flex-1">
                  <strong className="text-foreground">{existing.name}</strong> is listed: this adds a version, and the page fields you send replace its page.
                  {filled && <span className="mt-1 block text-[13px] text-muted">{filled}</span>}
                </span>
                <button type="button" onClick={fillFromPage} className={SECONDARY_SM}>
                  Fill in from its page
                </button>
              </div>
            )}
            <Field label={existing ? "What changed" : "Release notes (optional)"}>
              <textarea name="changelog" rows={3} placeholder={existing ? "Fixed the loot tab on today's Sunrise." : "First release."} className={AREA} />
              <Hint>
                {existing
                  ? "Shown on its Changelog tab under this version. Markdown."
                  : "Shown on its Changelog tab under this first version; leave it empty if there's nothing to say. Markdown."}
              </Hint>
            </Field>
          </fieldset>

          <fieldset className={`${CARD} space-y-5`}>
            <legend className="sr-only">Its page</legend>
            <h2 className="font-display text-xl font-semibold text-foreground">Its page</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Name">
                <input name="name" required maxLength={64} className={INPUT} />
              </Field>
              <Field label="Licence">
                <input name="license" required list="spdx-licences" placeholder="MIT, Apache-2.0, GPL-3.0-only…" autoComplete="off" className={INPUT} />
                <datalist id="spdx-licences">
                  {LICENCES.map((l) => (
                    <option key={l} value={l} />
                  ))}
                </datalist>
                <Hint>
                  Any{" "}
                  <a href="https://spdx.org/licenses/" className={LINK}>
                    SPDX licence
                  </a>{" "}
                  or expression, such as <code className={code}>MIT OR Apache-2.0</code>. Pick one from the list or type your own.
                </Hint>
              </Field>
            </div>
            <Field label="Summary">
              <input name="summary" required maxLength={160} className={INPUT} />
              <Hint>One line for the list.</Hint>
            </Field>
            <DescriptionField
              value={description}
              onChange={(d) => {
                setDescription(d);
                if (problems.description) setProblems((p) => ({ ...p, description: descriptionProblem(d) }));
              }}
              problem={problems.description}
            />
            {kind ? (
              <CategoriesField
                kind={kind}
                value={categories}
                onChange={(c) => {
                  setCategories(c);
                  setProblems((p) => ({ ...p, categories: undefined }));
                }}
                problem={problems.categories}
              />
            ) : (
              <p className="text-[13px] text-muted">Pick the kind above to see its categories.</p>
            )}
            <TagsField
              value={tags}
              onChange={(t) => {
                setTags(t);
                setProblems((p) => ({ ...p, tags: parseTags(t).problem }));
              }}
              problem={problems.tags}
            />
            <Field label="Authors">
              <input name="authors" placeholder="Alice, Bob" className={INPUT} />
              <Hint>Separated by commas.</Hint>
            </Field>
            <Field label="Source code">
              <input name="source" required type="url" pattern="https://.*" placeholder="https://github.com/you/your-mod" className={INPUT} />
              <Hint>Reviewers read it: the file must be built from it.</Hint>
            </Field>
            <IconField
              file={icon}
              onChange={(f, problem) => {
                setIcon(problem ? null : f);
                setProblems((p) => ({ ...p, icon: problem || undefined }));
              }}
              problem={problems.icon}
              current={existing?.icon}
              hint={
                existing
                  ? "Optional for a new version: it keeps its icon unless you upload one. A square PNG, 64 to 1024 pixels, at most 256 KiB."
                  : "A square PNG, 64 to 1024 pixels, at most 256 KiB. It is kept in the registry."
              }
            />
            <ScreenshotsField
              shots={shots}
              onChange={(s, problem) => {
                setShots(s);
                setProblems((p) => ({ ...p, shots: problem || undefined }));
              }}
              problem={problems.shots}
            />
            {existing && <Hint>New screenshots come after its current ones.</Hint>}
          </fieldset>

          <fieldset className={`${CARD} space-y-4`}>
            <legend className="sr-only">Signature</legend>
            <h2 className="font-display text-xl font-semibold text-foreground">Signature</h2>
            <p className="text-[14px] leading-relaxed text-muted">
              Optional, and recommended: with your{" "}
              <a href="https://jedisct1.github.io/minisign/" className={LINK}>
                minisign
              </a>{" "}
              key on the project, every later version must be signed with it, so nobody else can publish an update in your name.
            </p>
            <Field label="Public key">
              <input name="key" placeholder="RW…" autoComplete="off" className={INPUT} />
              <Hint>A new project&apos;s. Changing a published project&apos;s key is a pull request by hand.</Hint>
            </Field>
            <Field label="Signature">
              <input
                name="signature"
                type="file"
                accept=".minisig,application/octet-stream,text/plain"
                className="block w-full text-sm text-muted file:mr-3 file:h-9 file:rounded-lg file:border-0 file:bg-lavender file:px-3 file:text-sm file:font-medium file:text-foreground hover:file:bg-sky-surface"
              />
              <Hint>The file&apos;s .minisig.</Hint>
            </Field>
          </fieldset>

          <label className="flex items-start gap-3 text-[14px] leading-relaxed text-muted">
            <input name="own_work" type="checkbox" required className="mt-1 size-4 accent-accent-ink" />
            <span>
              I made this or have the right to publish it, under the licence I chose, and its source is at the address above. I accept the{" "}
              <Link href="/mods/policy" className={LINK}>
                mod policy
              </Link>{" "}
              and I am responsible for this project.
            </span>
          </label>

          <p>
            <button type="submit" disabled={busy} className={PRIMARY}>
              Submit for review
            </button>
          </p>
          <div role="status" aria-live="polite">
            {result && "pending" in result && <p className="text-sm text-muted">Checking the file and opening the pull request…</p>}
            {result && "ok" in result && result.ok && (
              <p className="text-lg text-muted">
                Submitted. Follow the review in{" "}
                <a href={result.url} rel="noreferrer" className={LINK}>
                  its pull request
                </a>
                : the checks&apos; report is there, and reviewers answer there.
              </p>
            )}
            {result && "ok" in result && !result.ok && <p className="rounded-xl bg-[#f07a6a]/10 px-4 py-3 text-sm text-danger-ink">{result.message}</p>}
          </div>
        </form>
      )}
    </div>
  );
}
