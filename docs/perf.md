# Performance captures

The viewer lives at https://playsunrise.net/perf. The site uses playsunrise.net; its TLS certificate covers the apex and *.playsunrise.net. perf.playsunrise.net redirects to the profiler, and other subdomains redirect to the apex. Pick a `.hzperf` file, paste or drop one, or open a shared capture link at `/perf/c/<id>`. Reading a local capture stays in the browser. `horizon-perf open FILE` serves the file once on 127.0.0.1 and opens `/perf#local=http://127.0.0.1:<port>/<token>`; the viewer fetches it, drops the fragment and opens it like a dropped file (the page's CSP allows `connect-src` to 127.0.0.1 and localhost only for /perf). **Share** shows what the capture may contain and asks before uploading; it creates a 30-day link and shows an owner-only delete token. The Compare tab accepts a second local file through the picker, Ctrl+V (⌘V on macOS), or drag-and-drop. Shared capture links open directly at `/perf/c/<id>`; there is no URL input form. A shared link can also be pasted or dropped onto Compare.

The UI moved from the game repository's `web/perf/`, including its pending UI fixes. `perf/` holds the viewer, with its own metadata (`routes/perf.tsx`) and client script (`src/layouts/PerfPage.astro`), `lib/perf/` owns the viewer helpers, and `messages/perf/en_us.json` contains its strings. The site's other root layouts continue to own their routes.

## Reader assets

The Rust reader remains in [sunrise-org/horizon](https://github.com/sunrise-org/horizon). The site checks in its WASM, matching JavaScript wrapper, fonts and icon, so normal builds require only Node 24. `vendor/perf/manifest.json` records the exact game revision and asset checksums. `vendor/perf/source.patch` preserves any reader changes that were not committed when the bundle was imported.

To reproduce or update a bundle, check out the recorded game revision, apply `source.patch` if nonempty, then run:

```sh
CARGO_TARGET_DIR=/projects/.cache/hz-targets/launch cargo xtask perf-wasm
cd /path/to/horizon-site
npm run perf:import -- /path/to/horizon /projects/.cache/hz-targets/launch/perf-wasm
npm test
npm run typecheck
npm run lint
npm run build
```

Import the reader and wrapper together. `npm run perf:check` verifies the bundle; it also runs before dev and production builds.

## Upload API

| Method | Path | Result |
| --- | --- | --- |
| POST | `/api/perf/captures` | Validate raw bytes, store them unchanged, return an id, temporary link and delete token |
| GET | `/api/perf/captures/<id>` | The original capture bytes with an immutable cache header |
| GET | `/api/perf/captures/<id>/meta` | Size, creation, expiry, share state and reader-derived summary |
| POST | `/api/perf/captures/<id>/share` | Pin for 30 days; needs `Authorization: Bearer <delete_token>` |
| DELETE | `/api/perf/captures/<id>` | Delete; needs the same owner token |
| POST | `/api/perf/sweep` | Remove expired or abandoned uploads; needs the service's sweep token |

The API is served by the site's server half, a separate Rust service that is not part of this repository; Caddy sends it every `/api/*` path.

All JSON replies use `Cache-Control: no-store`. Raw downloads use `application/vnd.horizon.perf` and `nosniff`. Invalid captures return 415, newer formats 422, oversized bodies 413, wrong tokens 403, full storage 507 and rate-limited uploads 429. The service first inflates the upload (at most 256 MiB, so a gzip bomb is refused), then opens it with the pinned `horizon_perf.wasm` under wasmtime with a fuel budget, a 512 MiB memory limit and a 10-second deadline; at most two validations run at once, and the module imports nothing. The service refuses to start unless the reader's SHA-256 is the one `vendor/perf/manifest.json` records.

S3 stores the original bytes. Postgres (schema `site`, table `captures`) stores the metadata and the hashed delete token; an advisory lock keeps the capacity check right across replicas. Temporary captures expire after one hour; sharing pins them for 30 days from the first share. Repeated shares do not extend retention. A five-minute job calls `POST /api/perf/sweep`; expired links stop working even before the sweep runs. New uploads cannot cross 90% of the configured capacity. Shared captures are never evicted early. One visitor may try `perf.client_hourly_uploads` uploads an hour, counted in memory by an HMAC of their address under a key made at start (never stored or logged), and everyone together gets `perf.hourly_uploads` captures that validate. At most `perf.concurrent_reads` uploads are held in memory at once (503 past that), each must keep up with `perf.upload_min_bytes_per_sec` after a `perf.upload_grace_secs` grace (a sender that falls behind gets its attempt back), and a capture arrives in full before it takes a validation slot; and at most `perf.shared_bytes_per_day` may be newly shared a day.

## Uploading from the game

The game tool supports `horizon-perf upload FILE`, `horizon-perf share FILE`, and share links in summary, query and diff. `PERF_UPLOAD_URL` overrides its upload endpoint.

## Timing lows

The summary shows 1% and 0.1% lows for FPS and ticks, plus the mean duration of each slow tail. A low is 1000 divided by the average duration of the slowest `ceil(count × fraction)` frames or ticks. Tick lows express work-based TPS capacity capped at 20, not observed scheduling cadence. The count and rounding rule are shown so short captures are not mistaken for large samples. Benchmark rows expose both stored FPS lows.

Regular captures need the updated game recorder's optional `SpanSummary.timing` field. Older captures remain readable and show unavailable lows; the viewer never estimates them from per-second percentiles, coarse histograms, or the limited slow-event list. Timing collection keeps at most one million durations (about 4 MiB per active side) and omits the summary if that bound or invalid timing data prevents a complete result.
