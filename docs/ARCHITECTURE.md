# Dashboard architecture

## Principles

1. **Design for the whole spec.** Every binary, milestone and user story in `UserLevelAssistant/plans/` has a home in the UI, even before `ulad` implements it.
2. **One seam to the daemon.** Components never call `fetch`. They use `UlaApi` (`src/lib/api/contract.ts`), which is split into slices (`tasks`, `brain`, `vault`, `helpers`, `doctor`…). Each slice has an HTTP implementation and a mock one.
3. **Capabilities, not versions.** `ulad` advertises `features: FeatureId[]` (`GET /api/capabilities`, proposed). A Milestone-1 `ulad` doesn't have that endpoint, so the client infers the M1 set. Modules check features and never compare version numbers.
4. **Security posture is visible.** Tiers are colour-coded the same way everywhere. Secret handles (`{{ULA_SECRET:x}}`) are always rendered as locked chips, and secret values are write-only form fields that get cleared after submit.
5. **Static and loopback-only.** No SSR, no Node at runtime. There's a strict CSP, and auth uses ulad's `HttpOnly; SameSite=Strict` cookie.

## Data flow

```text
            ┌───────────── daemon store (stores/daemon.svelte.ts) ──────────────┐
ulad ──SSE /api/events (when `events_sse` is advertised) ─▶ snapshot (tasks,    │
     ──GET /api/tasks every 30 s with it, every 2.5 s without ─▶ facts, prefs…) │
            └─────── derived: pendingApprovals, running, paused ───────────────┘
                                   │
          modules read the snapshot; detail views call api.<slice>.* on demand
                                   │
         mutations → api.<slice>.* → toasts.run() → daemon.refresh()
```

- `domain/live-sync.ts` decides between stream and polling. `ulad` only sends a snapshot when something changes, so a silent stream can't be told apart from an idle daemon. That's why the page keeps a 30 s poll while streaming, drops a stream that hasn't opened after 5 s, polls every 2.5 s after any stream error, and refreshes at once when the tab is shown, the window gets focus, the network comes back or the page is restored (D13).
- `401` anywhere → `UnauthorizedError` → the shell swaps to `LoginGate`.
- A proposed endpoint that returns `404/405/501` → `NotAvailableError`.

## Module system

A module is a folder under `src/lib/modules/<id>/`, a thin route, and one entry in `modules/registry.ts`:

```ts
{ id: 'doctor', title: 'Doctor', href: '/doctor', icon: 'stethoscope', group: 'system',
  requires: ['doctor'], milestone: 'm5', description: '…' }
```

The sidebar, its badges (approvals / quota-paused) and the "Mx" planned chips all come from the registry.

### Planned features: `FeatureGate`

```svelte
<FeatureGate feature="quota_status" milestone="m2" compact>
  {#snippet children(source)}<QuotaChain {source} />{/snippet}
</FeatureGate>
```

- If the feature is advertised, `source` is the live API.
- If it isn't, `source` is `preview()` (the mock daemon), and a dashed violet banner says which milestone delivers it.

Child components take `source: UlaApi` and load inside `$effect`. They don't know (or care) whether the data is real, so going live needs no UI edit.

### Adding a module

1. `src/lib/modules/<id>/<Name>Page.svelte` (use `PageHeader`, `Card` and the other `ui/` components).
2. `src/routes/<path>/+page.svelte` → `<Page />`.
3. Register it in `modules/registry.ts`.
4. For a new backend: add types to `api/types.ts`, a method to the right slice in `api/contract.ts`, implement it in `api/http.ts` and `api/mock/`, and document the endpoint in `docs/API_CONTRACT.md`.

## Design tokens

### Theme: "UAC Operations Terminal"

The visual language is an homage to the Union Aerospace Corporation consoles of DOOM (2016) / DOOM Eternal. All marks and artwork are original; nothing is copied from the games.

- **Dark (default), "Argent ops terminal":** gunmetal panels, Argent-orange primary, HUD green / hazard yellow / blood red status colours, Praetor cyan for vault handles, quota and previews.
- **Light, "Mars facility white":** warm clinical greys with the same role colours, darkened until they pass contrast.
- **Shape:** chamfered corners via the global `.frame` utility (`base.css`). Pseudo-elements paint the shape, so the element itself is never clipped and focus outlines stay visible. Tune it with `--cut`, `--frame-bg` and `--frame-border`.
- **Type:** Chakra Petch (`--font-display`) for headings, labels, buttons and nav, always uppercase. Inter stays the body face for readability, and JetBrains Mono is used for code. All three are bundled via `@fontsource`, because the CSP is `self`-only.
- **Decoration:** hazard stripes (`--hazard`), the background grid and scanlines, and the sector eyebrow above each page title. All of it is `aria-hidden` and sits at sub-perceptual contrast. It is dropped under `prefers-contrast: more` and `forced-colors`.

### Layers

The token structure mirrors the Figma design system ([Design 1](https://www.figma.com/design/OqHt6CWsPgd2M8RQSxqZyF), pages `03 Mini UI-irányelv` and `03 Design system`). Its variable collections (Paletta, Téma with Sötét/Világos modes, Térköz, Forma) carry the same UAC values as `tokens.css`.

| Layer | Prefix | Used by |
| :--- | :--- | :--- |
| Primitive | `--p-gun-900`, `--p-argent-500`, `--p-hud-300` | tokens.css only |
| Figma variables (Dark / Light) | `--ula-bg`, `--ula-surface`, `--ula-primary`, `--ula-warning`, `--ula-quota` … | tokens.css + rare direct use |
| Semantic aliases | `--bg-surface`, `--fg-muted`, `--accent`, `--danger`, `--tier-c`, `--focus` | components |

The `*-text` variants (for example `--accent-text` and `--warning-text`) are safe for text on every surface in their mode. The raw role colours are for fills only.

Status colours: running = Argent, Tier C approval = hazard yellow, quota 429 = Praetor cyan, done = HUD green, error = blood red. Tiers: **A** = green, **B** = orange, **C** = yellow. Red is reserved for errors, 401 and forbidden.

Rules enforced in code:
- At most one primary button per screen.
- Irreversible or privileged actions (Deny, Rollback, approval policy) need an explicit confirm or apply step.
- Error states need a border plus a text message, with an icon and an "Error:" prefix.
- Status is never colour-only (WCAG 1.4.1). Selected cards also show a filled diamond.

## Accessibility

Target: **WCAG 2.2 AA**. It's verified with axe-core (wcag2a/aa, wcag21aa, wcag22aa and best-practice rules) on every route in both themes, including the login gate. A 320px reflow check, forced-colors rendering and keyboard flows were also exercised in Chrome.

- **Contrast:** every `--fg*` and `*-text` token is ≥ 4.5:1 on canvas, surface, raised, hover and sunken in both modes. `--border-strong` (input edges) and `--focus` are ≥ 3:1. Re-check these numbers whenever you change a primitive.
- **Focus:** a real 2px `outline` in `--focus` (yellow on dark, near-black on light), offset 2px. Never use `box-shadow` alone, because it disappears in forced-colors mode.
- **Bypass and orientation:** a skip link to `#main`. `PageHeader` sets a unique `<title>` per page, which SvelteKit's route announcer reads on navigation. Card titles label their `<section>`.
- **Mobile nav:** below 960px it's a modal drawer. While it's closed it's `inert`. When it opens, focus moves to its close button, the rest of the page goes inert, Escape closes it, and focus returns to the menu button.
- **Composite widgets:**
  - `Tabs` is the APG tab pattern: roving tabindex, arrow/Home/End keys, a labelled `tabpanel`.
  - The provider and policy pickers are radiogroups with the same keyboard model (`ui/a11y.ts`).
  - The approval policy is staged: arrow keys only choose, and **Apply policy** commits.
- **Forms:** `Field` renders the hint or error as `${id}-hint`. Controls must set `aria-describedby="{id}-hint"`, plus `aria-invalid` when there's an error.
- **Live regions:** connection status, toasts (polite region and assertive region for errors), copy-to-clipboard results, stream state, filter result counts, doctor runs and helper output.
- **Toasts:** auto-dismiss pauses while the pointer or focus is on the stack (WCAG 2.2.1). Every dismiss button is labelled with the toast's title.
- **Targets:** interactive targets are ≥ 24×24px (WCAG 2.5.8).
- **Scrolling:** scrollable code blocks and tables are keyboard-focusable.
- **User preferences:** `prefers-reduced-motion` stops all animation. `prefers-contrast: more` strengthens borders and secondary text and removes textures. `forced-colors` swaps decorative fills for system colours, and selected states use `Highlight`.
- **Hidden text:** screen-reader-only text uses `.visually-hidden`. Svelte trims whitespace at the edges of an element, so write leading or trailing spaces as `{' '}`.
