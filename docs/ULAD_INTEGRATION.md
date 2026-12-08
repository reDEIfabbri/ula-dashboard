# Serving the dashboard from ulad

`npm run build` writes a fully static site to `build/`:

```text
build/
├── index.html, tasks.html, brain.html, …   one prerendered shell per route
├── 200.html                                 SPA fallback
├── favicon.svg
└── _app/immutable/…                         hashed JS/CSS (+ .gz / .br)
```

## Option A: vendor the build into ulad (recommended)

1. Copy or sync `build/` to `UserLevelAssistant/internal/webui/dist/` (e.g. `make dashboard` running `npm --prefix ../ula-dashboard run build && rsync -a --delete ../ula-dashboard/build/ internal/webui/dist/`).
2. Replace `handleIndex` with a file server over the embedded FS:

```go
//go:embed all:dist
var distFS embed.FS

func (s *Server) handleIndex(w http.ResponseWriter, r *http.Request) {
	sub, _ := fs.Sub(distFS, "dist")
	p := strings.TrimPrefix(path.Clean(r.URL.Path), "/")
	switch {
	case p == "" || p == ".":
		p = "index.html"
	case !strings.Contains(path.Base(p), "."):
		p += ".html" // /tasks → tasks.html (prerendered shell)
	}
	if _, err := fs.Stat(sub, p); err != nil {
		p = "200.html" // SPA fallback
	}
	if strings.HasPrefix(p, "_app/immutable/") {
		w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
	} else {
		w.Header().Set("Cache-Control", "no-cache")
	}
	http.ServeFileFS(w, r, sub, p)
}
```

`/api/*` and `/stream.*` are registered on more specific patterns, so they keep precedence. Keep the old `indexHTML` behind a build tag (e.g. `-tags legacyui`) until the new UI reaches parity for testing.

## Option B: separate static server (development only)

`npm run dev` proxies `/api`, `/stream.mjpeg` and `/stream.ts` to `ULA_DAEMON_URL`, so the auth cookie stays same-origin. Don't expose the dev server beyond loopback.

## Security checklist

- Same origin only: no CORS headers on ulad.
- The CSP is emitted by SvelteKit (`vite.config.ts → csp`), and `connect-src 'self'` must stay.
- The UI never reads `api_key` or secret values. `GET` responses must keep stripping them server-side, as `handleTasks` / `handleBrain` already do.
