# Contributing to playsunrise.net

Thanks for helping with Sunrise's site. This repository is the site's source: pull requests here are reviewed and
merged here.

- Node 24 or newer. Before you open a pull request: `npm ci`, then `npm run lint && npm run typecheck && npm test &&
  npm run build`. CI runs the same and checks that the build leaves no tracked changes.
- Text goes in `messages/<lang>.json`; `es.json` must have every key.
- Change a page's look only on purpose, and show it (before/after screenshots; `scripts/screens.mjs` takes them).
- Keep pull requests small and about one thing.

## Sign your commits off (DCO)

Every commit must carry a `Signed-off-by:` line with its author's name and email, certifying the
[Developer Certificate of Origin](https://developercertificate.org/). `git commit -s` adds it; to add it to commits
you already made, `git rebase --signoff main` and force-push your branch. The `dco` check fails without it.

## Licence

Your contribution is licensed under this repository's terms: see [LICENSING.md](LICENSING.md).
