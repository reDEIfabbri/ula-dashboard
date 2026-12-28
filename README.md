# ULA Operator Dashboard

The web console for [UserLevelAssistant](https://github.com/reDEIfabbri/UserLevelAssistant) (`ulad`). It's a static SvelteKit SPA that `ulad` embeds and serves on `127.0.0.1:8420`, next to its `/api/*` routes and the `:99` streams. `ulad` ships a build of a **pinned commit** of this repo (see [Shipping a change](#shipping-a-change-to-ulad)).

It covers the **full ULA spec**, not only what `ulad` implements today. Each feature that doesn't have a backend yet renders against preview data with a visible **"Preview · planned for Mx"** banner. When `ulad` starts advertising that capability, the same screen switches to live data with no UI change.

| Area | Module | Backend today |
| :--- | :--- | :--- |
| Operate | Overview · Tasks (approve/deny, rollback, export, audit timeline, `reproduce.sh`) · Live desktop (`:99` MJPEG + `ula-see`/`ula-gui`) | ✅ M1 |
| Operate | `/etc` history · Recipes & fleet | per-task export ✅, rest planned M2 |
| Configure | Brain (providers, CLI bridge, strict-local) · Vault · Policy | ✅ M1 |
| Configure | Failover chain & quota · OAuth device login · DLP layer status | planned M2 |
| System | Helpers (all 40 binaries, Tier A/B/C) · Fact cache | catalog ✅, live inventory M3 |
| System | Doctor · Platform (PAL) | planned M5 / M4 |

## Quick start

```sh
sh scripts/install-deps.sh   # or `npm ci` on a normal (exec-capable) filesystem
npm run dev:mock             # fully offline, in-browser mock daemon → http://localhost:5173
npm run dev                  # proxies /api + /stream.* to ulad (ULA_DAEMON_URL, default 127.0.0.1:8420)
```

Get the operator token for the login screen with `ula token`.

```sh
npm run check   # svelte-check + TypeScript (strict)
npm test        # vitest
npm run build   # → build/ (static, precompressed .gz/.br), ready for go:embed
```

> **`noexec` drives.** If the checkout lives on a `noexec` mount (for example an NTFS/fuseblk data drive), Node can't load Vite's native Rolldown addon. `scripts/install-deps.sh` installs `node_modules` under `~/.cache/ula-dashboard` and symlinks it in. Plain `npm install <pkg>` replaces that symlink, so to add a dependency, edit `package.json` and re-run the script.

## Shipping a change to ulad

UserLevelAssistant vendors a build of one pinned commit of this repo into `internal/webui/dist/` and embeds it with `go:embed`, so installing ULA never needs Node.js. After pushing a change here, in the UserLevelAssistant checkout:

```sh
# set DASHBOARD_REF in the Makefile to the new commit, then
make dashboard            # builds that commit from GitHub into internal/webui/dist/
git add Makefile internal/webui/dist && git commit
```

Builds are reproducible: `make dashboard` sets `ULA_DASHBOARD_VERSION` to the commit, which becomes SvelteKit's `version.name`, and CI (`make dashboard-check`) rebuilds the pin and fails if `dist/` differs. Push this repo before the UserLevelAssistant commit that pins it. While developing, `make dashboard DASHBOARD_DIR=../ula-dashboard` builds a local checkout as it is.

## Layout

```text
src/
├── routes/                 thin route files: one <Page/> per module
└── lib/
    ├── api/                the only seam to ulad
    │   ├── types.ts        wire contracts (mirrors Go json tags) + proposed contracts
    │   ├── contract.ts     UlaApi interface, sliced per domain
    │   ├── http.ts         real ulad implementation
    │   └── mock/           in-browser fake daemon + fixtures from the user stories
    ├── domain/             spec knowledge: helper catalog, task states, providers, roadmap
    ├── stores/             Svelte 5 rune stores: daemon (SSE with poll fallback), theme, toasts
    ├── modules/            one folder per feature + registry.ts + FeatureGate.svelte
    ├── shell/              sidebar (generated from registry), topbar, login gate
    ├── ui/                 token-driven component kit
    └── design/             tokens.css (primitive → semantic, dark/light) + base.css
```

Further reading:
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): module system, data flow, design tokens, how to add a module.
- [docs/API_CONTRACT.md](docs/API_CONTRACT.md): existing endpoints, plus the proposed endpoints `ulad` needs for every planned module.
- [docs/ULAD_INTEGRATION.md](docs/ULAD_INTEGRATION.md): how `ulad` embeds and serves `build/`.
