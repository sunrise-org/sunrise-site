# playsunrise.net (frontend/site)

Read [README.md](README.md) first: how a page is made, the islands, live data, the Caddyfile, the rules the site keeps
and the cutover. The server routes are the Rust service in `services/site`.

- A client component keeps `"use client"`; its props must be JSON. Never add an inline `<script>`: the CSP is `'self'`.
- Change a page's look only on purpose: compare `scripts/screens.mjs` shots before and after.
- `/data/journal.json` ids never change (`services/site`, golden tests); don't touch `services/site/tests/journal/reference`.
- Text goes in `messages/<lang>.json`; `es.json` must have every key.
- Before a PR: `npm run lint && npm run typecheck && npm test && npm run build`, then `scripts/axe.mjs` on the built site.
