import Link from "@/components/link";
import type { ReactNode } from "react";
import { pageMetadata } from "@/components/site";

export const metadata = pageMetadata({
  title: "Privacy · Sunrise",
  description:
    "What this site keeps about you: no cookies for visitors, no ads or cross-site tracking, anonymous visit counts, release view counts and the captures you upload.",
  path: "/privacy",
});

const LINK =
  "text-[#fbe2c4] underline decoration-[#fbe2c4]/40 underline-offset-4 transition-colors hover:text-white";

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-12">
      <h2 className="font-display text-[1.6rem] leading-tight font-semibold tracking-[-0.02em] text-white">
        {title}
      </h2>
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  );
}

export default function PrivacyPage() {
  return (
    <main id="main-content" tabIndex={-1}>
      <article className="mx-auto w-full max-w-3xl px-6 pt-32 pb-20 text-[16px] leading-relaxed text-pretty text-muted sm:pt-40 sm:pb-28 lg:px-10">
        <p className="text-sm font-medium text-muted">Privacy</p>
        <h1 className="mt-4 font-display text-[clamp(2.25rem,6vw,4rem)] leading-[1.04] font-semibold tracking-[-0.035em] text-foreground">
          <span className="block">This site keeps</span>
          <span className="text-accent block pb-1">almost nothing.</span>
        </h1>
        <p className="mt-6 text-lg text-white/70">
          What this website keeps about you, and what it doesn&apos;t.
        </p>

        <Part title="In short">
          <ul className="list-disc space-y-2 pl-5 marker:text-white/30">
            <li>
              No cookies for visitors, no ads and no tracking across sites.
            </li>
            <li>
              Cloudflare Web Analytics counts visits anonymously and without
              cookies.
            </li>
            <li>
              Opening a release adds one to its count. Nothing about you is
              stored with it.
            </li>
            <li>
              Signing in, where a deployment offers it, sets a session cookie
              from the service you sign in to.
            </li>
            <li>
              Uploading a performance capture stores the file you upload, and
              nothing about you.
            </li>
            <li>
              To count you once and limit uploads per person, the server keeps a
              keyed hash of your address in memory only, for a day at most; it
              is never written down or logged, and is gone when the server
              restarts.
            </li>
          </ul>
        </Part>

        <Part title="Release views">
          <p>
            Each release on{" "}
            <Link href="/releases" className={LINK}>
              Releases
            </Link>{" "}
            shows how many times it was opened. When you open one, the server
            adds one to that release&apos;s number and stores nothing else.
            Your browser remembers which releases it has counted, and the
            server remembers in memory, for a day, a keyed hash of your
            address, so opening one again doesn&apos;t count twice.
          </p>
        </Part>

        <Part title="Visit counts">
          <p>
            Cloudflare, which serves this site, adds its Web Analytics script to
            every page. It records which page was viewed, the site that linked
            to it, your country, your browser, operating system and kind of
            device, and how fast the page loaded. It sets no cookies, stores
            nothing in your browser, doesn&apos;t fingerprint you and builds no
            profile of you; the site sees only totals. Cloudflare handles this
            under its{" "}
            <a
              href="https://www.cloudflare.com/privacypolicy/"
              target="_blank"
              rel="noreferrer"
              className={LINK}
            >
              privacy policy
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
            .
          </p>
        </Part>

        <Part title="Signing in">
          <p>
            The staff dashboards and the mod registry&apos;s sign-in are
            services this site passes your requests on to; they are configured
            per deployment. When you sign in, the cookie that service sets is
            passed back to your browser and sent only with later requests to the
            same service. This site keeps no account of its own.
          </p>
        </Part>

        <Part title="Performance captures">
          <p>
            Opening a{" "}
            <code className="font-mono text-[0.9em] text-[#fff0e2]">
              .hzperf
            </code>{" "}
            file on{" "}
            <Link href="/perf" className={LINK}>
              /perf
            </Link>{" "}
            reads it in your browser and uploads nothing.{" "}
            <strong className="font-medium text-white/85">Share</strong> asks
            first, then uploads the file as it is. The capture is stored for one
            hour; if you share it, it is kept for 30 days. The server also keeps
            a hash of the delete token your browser receives. It limits uploads
            per person by the same in-memory hash of your address, kept for an
            hour, and limits how many captures everyone together can upload.
            The
            token itself stays in your browser&apos;s session storage and lets
            you delete the capture. A capture can name the world, the players,
            the mods and the machine it was recorded on: check what it contains
            before you share it.
          </p>
        </Part>

        <Part title="What stays in your browser">
          <p>
            A few choices are kept in your browser&apos;s local or session
            storage and are never sent to the server: which releases you have
            opened and counted, whether the Hub reads in simple or technical
            words, and
            short-lived notes while you fill in an application or a share.
          </p>
        </Part>

        <Part title="What the server fetches">
          <p>
            To show releases, the roadmap, contributors and mods, the server
            fetches them from GitHub and, where configured, from the mod
            registry and the telemetry service. Those requests carry nothing
            about you. It also fetches the GitHub and Discord avatars the pages
            show, so your browser loads them from this site and not from those
            services. Downloads link to github.com, which has its own{" "}
            <a
              href="https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement"
              target="_blank"
              rel="noreferrer"
              className={LINK}
            >
              privacy statement
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
            .
          </p>
        </Part>

        <Part title="Questions">
          <p>
            Ask what this site holds about you, or have it deleted, by opening
            an issue on{" "}
            <a
              href="https://github.com/sunrise-org/sunrise/issues"
              className={LINK}
            >
              sunrise-org/sunrise
            </a>
            . The site keeps nothing that names you, so there is no entry to
            look up by your address.
          </p>
        </Part>
      </article>
    </main>
  );
}
