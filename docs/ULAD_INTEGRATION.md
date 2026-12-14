# Serving the dashboard from ulad

`npm run build` writes a fully static site to `build/`:

```text
build/
├── index.html, tasks.html, brain.html, …   one prerendered shell per route
├── 200.html                                 SPA fallback
├── favicon.svg
└── _app/immutable/…                         hashed JS/CSS (+ .gz / .br)
```

## How ulad serves it (implemented)

1. UserLevelAssistant's `make dashboard` (`scripts/build-dashboard.sh`) fetches the commit pinned as `DASHBOARD_REF`, runs `npm ci && npm run build` with `ULA_DASHBOARD_VERSION=<commit>`, and syncs `build/` to `internal/webui/dist/` without the `.gz`/`.br` copies (pointless over loopback). The result is committed; CI's `make dashboard-check` verifies it byte for byte.
2. [`internal/webui/ui.go`](https://github.com/reDEIfabbri/UserLevelAssistant/blob/main/internal/webui/ui.go) embeds `all:dist` and serves it from `handleIndex`:
   - `/` → `index.html`; `/tasks` → `tasks.html` (prerendered shell); other extension-less paths → `200.html` (SPA fallback); a missing file with an extension → 404
   - unknown `/api/*` and `/stream.*` paths stay **404**, never the SPA fallback, because the client reads 404 as "feature not available"
   - `_app/immutable/*` is cached for a year, everything else is `no-cache`
   - only `GET`/`HEAD`
3. Every response also carries `X-Frame-Options: DENY` and `Content-Security-Policy: frame-ancestors 'none'` (a `<meta>` CSP cannot forbid framing), `X-Content-Type-Options: nosniff` and `Referrer-Policy: no-referrer`.

The previous single-page UI is still available in ulad with `go build -tags legacyui`.

## Option B: separate static server (development only)

`npm run dev` proxies `/api`, `/stream.mjpeg` and `/stream.ts` to `ULA_DAEMON_URL`, so the auth cookie stays same-origin. Don't expose the dev server beyond loopback.

## Security checklist

- Same origin only: no CORS headers on ulad.
- The CSP is emitted by SvelteKit (`vite.config.ts → csp`), and `connect-src 'self'` must stay.
- The UI never reads `api_key` or secret values. `GET` responses must keep stripping them server-side, as `handleTasks` / `handleBrain` already do.
