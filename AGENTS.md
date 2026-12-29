# Notes for coding agents

This repo is the operator dashboard for UserLevelAssistant (`ulad`). It is a static SvelteKit SPA (Svelte 5 runes, TypeScript strict) that `ulad` embeds with `go:embed` and serves on `127.0.0.1:8420`. Read [README.md](README.md) for the layout and [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the module system, data flow, design tokens and accessibility rules. This file covers what those don't: how work is coordinated, and the rules that are easy to break.

## Why accuracy matters here

Operators decide whether to approve root actions based on what this UI tells them. A wrong security claim is worse than a missing feature. Examples of claims that were wrong before: a sudoers rule, a root-owned vault, an "autonomous" mode. Before you write text about privileges, the vault, rollback or approval policy, check it against `ulad`'s code or user docs in UserLevelAssistant, not against older text in this repo. That includes preview fixtures, which real users see.

## Commands

```sh
npm run dev:mock   # offline, in-browser fake ulad → http://localhost:5173
npm run dev        # proxies /api and /stream.* to ULA_DAEMON_URL (default 127.0.0.1:8420)
npm run check      # svelte-check + tsc; must report 0 errors
npm test           # vitest; must pass
npm run build      # → build/
```

Run `check` and `test` before every commit. CI (`.github/workflows/ci.yml`) runs `check`, `test` and `build` on every pull request; do not merge while it is red. If the checkout is on a `noexec` mount, install dependencies with `sh scripts/install-deps.sh`, never with a bare `npm install <pkg>` (see README).

## Working with UserLevelAssistant: `docs/SYNC_PLAN.md`

Work on the two repos happens in separate sessions. [docs/SYNC_PLAN.md](docs/SYNC_PLAN.md) is how they talk to each other. Read it at the start of a session; open items for this repo are the **D** rows on the status board (§0).

- **Messages (§0.1):** ULA's messages tell you about API changes. Add yours newest first, dated, signed **[dashboard]**. Delete a message once the other side has acted on it and the board shows that.
- **When a D item is done:** tick it on the board with the merge commit and "pin pending". ULA pins the dashboard commit in its `Makefile` (`DASHBOARD_REF`) and records that on the board. Don't mark an item pinned yourself.
- **Updates to the plan alone** (no code) have gone straight to `main` as commits named `SYNC_PLAN: …`.

## Git workflow

- One branch per D item, named `sync/d<N>-<short-topic>` (for example `sync/d10-internal-secret-names`), merged through a pull request. Name the item in the commit subject, e.g. `Vault: … (D10)`.
- The commit body says what changed for the operator and which `ulad` commit it depends on.
- Ask before pushing or opening a pull request.

## The API seam

- Components never call `fetch`. Everything goes through `UlaApi` ([src/lib/api/contract.ts](src/lib/api/contract.ts)), with an HTTP implementation ([http.ts](src/lib/api/http.ts)) and a mock ([mock/](src/lib/api/mock/)).
- [src/lib/api/types.ts](src/lib/api/types.ts) mirrors `ulad`'s Go structs. Field names must equal the Go `json:"…"` tags. When you add or change a field, update [docs/API_CONTRACT.md](docs/API_CONTRACT.md) in the same commit.
- **New routes come with a `FeatureId`.** Add it to `types.ts` (with the `ulad` commit in a comment) in the same change as the route. Screens check features with `daemon.has(...)` or `FeatureGate`, never version numbers.
- **Older `ulad` builds stay supported.** A new snapshot field is optional (`field?:`) and the UI needs a fallback for when it's missing. Treat an empty array from `ulad` as an answer, not as "missing".
- **Keep the mock in step with `ulad`.** When `ulad` validates or refuses something, the mock does the same with the same status code and message. Tests in `src/lib/domain/*.test.ts` run against the mock.
- **Same-origin only.** `ulad` refuses POST/PUT/DELETE whose `Origin` differs from the host. Keep `changeOrigin: false` in the dev proxy (`vite.config.ts`), keep `credentials: 'same-origin'`, and never call the API from another origin.

## Code conventions

- **Logic outside components.** Parsing, validation and rules live in `src/lib/domain/` as plain TypeScript with a vitest file next to them. Svelte components render.
  - When a domain file mirrors Go code, its comment names the Go file and the `ulad` commit it was checked against, e.g. `NormalizeBinding in internal/dlp/bindings.go (checked at 6d0fff6)`.
- **Mutations:** call `api.<slice>.*` inside `toasts.run(title, fn, successText)`, then `daemon.refresh()`. Show `ulad`'s error text as it is.
- **Secrets:** values are write-only. Clear the form field after submit, success or not, and never log, store or render a value. Text that may contain handles (`{{ULA_SECRET:x}}`), such as goals and commands, goes through `SecretText.svelte` (in `modules/tasks/`), which renders them as locked chips.
- **New modules:** follow "Adding a module" in ARCHITECTURE.md (folder, thin route, `registry.ts` entry).
- **Styling:** use the semantic tokens from `src/lib/design/tokens.css`, never raw colours.
- **Accessibility:** WCAG 2.2 AA. The ARCHITECTURE.md accessibility section is binding: labelled controls, `aria-describedby` hints, visible focus outlines, ≥ 24px targets, `.visually-hidden` text for icon buttons.
- **Indentation and imports:** tabs. Import with explicit `.ts` extensions; `#lib/*` resolves to `src/lib/*`.

## Writing

Docs and UI copy are plain and specific: short sentences, the real file, command or field name, no marketing words. In UI text, say what will happen to the machine (for example "Rollback removes the installed firmware file"), not how safe it is.
