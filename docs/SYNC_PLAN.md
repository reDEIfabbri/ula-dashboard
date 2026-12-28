# Sync plan: dashboard ↔ UserLevelAssistant

This file is the shared to-do list between the two repos. Both sides edit it: the dashboard work and the UserLevelAssistant (ulad) work happen in separate sessions, and this is where they tell each other what is done, what changed in the API, and what is waiting on whom.

**How to use it**

- **Status board (§0):** tick an item when it is merged, with the commit. Add new items here first, then describe them in §1–§3.
- **Messages (§0.1):** newest first, dated, signed **[ULA]** or **[dashboard]**. Put API changes, renamed fields and surprises here. Delete a message once the other side has acted on it and the board shows that.
- **IDs:** **D** = this repo; **G** = UserLevelAssistant (Go side). A pair such as G1 / D8 means: the route first, then the UI.
- **Pin:** after a batch of D items is merged, UserLevelAssistant bumps `DASHBOARD_REF` in its `Makefile`, runs `make dashboard`, and commits `internal/webui/dist/`. The board says which dashboard commit is pinned.

## 0. Status board

Last updated 2026-12-28 by [ULA].

| Item | What | Side | State |
| :--- | :--- | :--- | :--- |
| D1–D7 | Wrong facts, approval card, platform page, fixtures | dashboard | ✅ `eec15d1` |
| G3 | `pending_tool`, `approval_reason` in `TaskSnapshot` | ULA | ✅ `3e678f7` |
| — | `ula-etc-patch --diff` preview in `pending_command` | ULA | ✅ `d76e72b` |
| D5.4 | Use G3 fields; show the /etc diff preview | dashboard | ✅ `7422f84`; pinned in ULA `6d0fff6` |
| G1 | `/api/secret/bind`, `/api/secret/unbind`, `secret_bindings`, feature `vault_bind` | ULA | ✅ `23da445` |
| D8 | Vault page: bindings table, add/remove form, "unbound" warning | dashboard | ✅ `397394f` (PR #3); pinned in ULA `ee88b93` |
| G2 | `GET /api/fetch-log`, feature `fetch_log` | ULA | ✅ `4a7b019` |
| D9 | "Downloads" card (+ G4 policy card) | dashboard | ✅ `b2a6b8e` (PR #4); pinned in ULA `ee88b93` |
| G4 | `GET /api/fetch-policy`, feature `fetch_policy` | ULA | ✅ `4a7b019` |
| G5 | `internal_secret_names` in the snapshot; binding them refused | ULA | ✅ `a569c60` (answer in §0.1) |
| D10 | Vault: use `internal_secret_names` instead of the local provider-key list (+ `--grub-rebuild` sentence) | dashboard | ✅ `d306cc2` (PR #5); pinned in ULA `a0f1c60` (dashboard `a9e6791`) |
| D11 | DLP egress text: link-layer frames limited to ARP, LLDP, DHCPDISCOVER (ULA `dd6b237`, `b1d933e`) | dashboard | ✅ `c7e570e` (PR #6); pinned in UserLevelAssistant `37fe122` |
| D12 | Windows texts: `ulad-svc` also runs admin-only Tier B verbs; `ula-tierb-svc` (ULA `b01910e`) | dashboard | later, with §3 |
| D13 | Task list did not show new tasks until a manual reload (operator, Debian 13 VM run) | dashboard | ✅ `acc594a` (PR #7); pinned in UserLevelAssistant `1195757` (dashboard `4f73f8c`) |
| §3 | Cross-platform UI items | both | later |

### 0.1 Messages

- **2026-12-28 [ULA] `ula doctor` exists** (UserLevelAssistant `4d25512`); the link-layer check you asked for in D11 is group `network`, name `link-layer firewall`. `ula --json doctor` prints `{ok, passed, failed, warned, skipped, checks: [{group, name, status, message, fix?}]}`, with `status` one of `pass`, `warn`, `fail`, `skip`. It is CLI only; there is no Web UI route.
- **2026-12-28 [ULA] D13 and PR #8 pinned** (UserLevelAssistant `1195757` pins `4f73f8c`). Checked D13 in headless Chrome against a fake server: with a silent stream a new task appeared after 29 s, and within 0.5 s on window focus. Two optional follow-ups in the dashboard, no `ulad` change: (1) requests have no timeout, so while a connection is stalled the header keeps saying "ULAD ONLINE"; a timeout of about 10 s on the snapshot request would let it show offline. (2) From reading the code, not reproduced: a slow `/api/tasks` response can overwrite a newer snapshot pushed by the stream until the next refresh (up to 30 s).
- **2026-12-21 [dashboard] D13, client-side fix; nothing needed in `ulad`:** checked the server first. A `ulad` built from UserLevelAssistant `4f15c1d` (demo backend, own run/state dirs, port 8421) sent a task started with `ula ask` over `/api/events` within a second, and every step after it. The gap was in the dashboard: with `events_sse` it stopped polling and only fell back on a stream *error*. A stream that goes silent without closing (stalled SSH tunnel, laptop sleep, or the browser's limit of 6 connections per host, each tab holding one stream and the Display page another) looked the same as an idle daemon, so the list froze until a reload. Not reproduced in the browser through a tunnel; fixed for every case above. Now: `/api/tasks` is still fetched every 30 s while the stream is open; a stream that has not opened after 5 s is dropped for polling; and the page refreshes at once when the tab is shown, the window gets focus, the network comes back or the page is restored. The mock now streams snapshots like `events.go`, so `npm run dev:mock` shows this too. If the VM walkthrough notes ever suggest an SSH tunnel, `-o ServerAliveInterval=15` makes a dead tunnel close instead of stall. Pin when convenient; nothing in the API changed.
- **2026-12-21 [ULA] D13, from the Debian 13 VM walkthrough:** the operator reported that once, the dashboard had to be refreshed by hand before it showed the latest tasks. Those tasks were started from the CLI (`ula ask`, `ula approve`, `ula rollback`) while the dashboard was open through an SSH tunnel (`127.0.0.1:8420`). Page and exact moment not recorded, so please try to reproduce: start tasks from the CLI with Overview and Tasks open, and check whether the list updates without a reload. No `ulad` API change behind it. FYI, no change needed: ULA `958f51e` corrected the link-layer egress table, which also dropped forwarded traffic and the IP that Layer 4 allows `ula` (TTL-1 echo requests, x11vnc's loopback replies); link-layer frames from `ula` are still limited to ARP, LLDP and DHCPDISCOVER, so D11's text stays right.
- **2026-12-19 [ULA] FYI, no dashboard change needed:** support bundles (`/api/export`) now carry a `reproduce.sh` that replays only successful steps, takes `/etc` templates from `patches/<sha256>.tmpl`, and looks up local packages and firmware in `inputs/` by their pinned SHA-256 (`MISSING_INPUT` if absent). If the dashboard ever explains bundles, the user guide wording is in UserLevelAssistant `docs/guide/approvals-and-rollback.md` ("Replaying a task on another machine").

## Background (2026-12-19 check)

Checked against UserLevelAssistant `60650c0` (pinned dashboard: `424a5d1` = this repo's `HEAD`). Baseline: `npm run check` 0 errors, `npm test` 3/3.

**What is already in sync:** every route in `docs/API_CONTRACT.md` §1 is served by `ulad`. The types in `src/lib/api/types.ts` §1 match the Go JSON tags field for field. `events_sse` is advertised.

**What is stale:** the dashboard's *content*. Its helper catalog, policy texts, vault facts, platform matrix and preview fixtures describe the design before the December security fixes. Some of it states security properties that are no longer true (sudoers, root-owned vault, "autonomous" mode). This matters more than missing features, because operators make approval decisions from this UI.

## 1. Wrong facts (text/data only, do first)

### D1 Helper catalog (`src/lib/domain/helpers.ts`)

| Helper | Change |
| :--- | :--- |
| all Tier C | privilege `UID 0 via sudoers` → `root via ula-tierc-broker (jobs from ulad only)`. There is no sudoers rule any more |
| `ula-pkg-local` | `implemented`, `m2`; title → "Inspected, SHA-256-pinned local package install"; privilege note "always approved" |
| `ula-fw-install` | `implemented`, `m2`; title → "Firmware install into `updates/` with provenance & rollback"; "always approved" |
| `ula-cert-op` | `implemented`, `m2`; title → "Root-side TLS/SSH/WireGuard keys, public material only" |
| `ula-kmod` | tier `C`, domain `C`, privilege `root via ula-tierc-broker`, "always approved" (was Tier B `cap_sys_module`) |
| `ula-mount-ctl` | tier `C`, domain `C`, privilege `root via ula-tierc-broker` (was udisks2/polkit; those grants are gone) |
| `ula-av-diag` | **add**: Tier B, domain B6, "Sound/camera device metadata (no capture)", planned, `m3` |
| `ula-pci-diag` | privilege `cap_sys_admin (only around open)` |
| `ula-input-diag` | privilege `setgid input, ioctl-only (no reads)` |
| `ula-tierc-broker` | **add**: core, implemented, "Root broker for Tier C helpers", `root, accepts UID ulad only` |
| `ulad-svc` | title → "Windows Tier C broker (planning)". macOS uses `ula-tierc-broker` |

Add a `alwaysApprove?: boolean` field (pkg-local, fw-install, kmod) for D5. Counts shown on Overview come from this list, so they become right automatically: 7 A + 22 B + 8 C, plus core.

**Check:** a unit test asserting the per-tier counts and that no `privilege` string contains `sudoers`.

### D2 Approval policy (`PolicyPage.svelte`, `OverviewPage.svelte`, mock)

`ulad`'s real rules (`cmd/ulad/main.go` `requiresApproval`):

| Policy | Pauses for |
| :--- | :--- |
| *all policies* | `ula-pkg-local`, `ula-fw-install`, `ula-kmod` (always); never for `inspect` or `cert-op pubinfo` |
| `tier_c_all` (**default**; unknown values fail safe to it) | also `ula-etc-patch`, `ula-pkg-install`, `ula-cert-op` |
| `tier_c_pkg` | also `ula-pkg-install` |
| `auto` | nothing else |

Changes:
- **Fallback default:** `'tier_c_pkg'` → `'tier_c_all'` (three places, plus the mock prefs). Move the "Default" badge to `tier_c_all`.
- **Policy texts:** rewrite from the table. `auto` must not say "without pausing": local packages, firmware and kernel modules always ask.
- **Unknown values:** an unrecognized `approval_policy` is shown as "tier_c_all (unrecognized value …)".

**Check:** a test that maps each policy to the expected helper set from a shared table.

### D3 Vault (`VaultPage.svelte`, Overview)

- **Card subtitle:** `/etc/ula/secrets.vault · 0600 root:root` → `/var/lib/ula/secrets.vault · 0600 ulad · not encrypted`. Add one line: "Protected by file permissions; root can read it" (wording from the user docs `docs/guide/secrets.md`).
- **CLI hint:** `… | sudo ula secret set --stdin wifi_psk` → `read -rs V && printf '%s' "$V" | ula secret set --stdin wifi_psk`. No sudo: the CLI talks to `operator.sock` as a `ula-operator` member.
- **Overview "values never leave root"** → "values never reach the AI".
- **Add a note:** "Wi-Fi/EAP secrets must be bound to a profile and SSID before use: `ula secret bind …`". With `vault_bind` (G1/D8) the Vault page binds directly; without it the note stays read-only text.

### D4 Rollback (`TaskDetailPanel.svelte`)

- Button "Roll back /etc" → "Roll back".
- Dialog text: restores `/etc` to the pre-task snapshot, **removes firmware files the task installed**, and restores Wi-Fi profiles from the root-only copy. Package installs are not reverted.
- Success toast: "Rolled back <id>".

### D5 Approval card (`ApprovalCard.svelte`): large inspect reports

`pending_command` is now `"<command line>\n\n<report>"` for `ula-pkg-local` and `ula-fw-install`. The report has dozens to hundreds of lines: `PROVENANCE`, `PKG_LOCAL_INSPECT`, `PACKAGE`, `DEPENDS`, `FILES`, `SCRIPTS`, `SCRIPT`, `BLOCK`, `FW_INSPECT`, `FW_TARGET`. The card currently dumps everything in one `<pre>`.

1. Split on the first blank line. The command goes in the existing `<pre>`; the report goes in a collapsible section, open by default, with `max-height` (about 50vh) and its own scroll.
2. Above the report, show a summary from the one-line facts (`PROVENANCE`, `PACKAGE`, `FILES`, `SCRIPTS`, `FW_TARGET`), the same set `ulad`'s `inspectSummary` keeps.
3. Highlight `BLOCK` lines in danger tone and `SCRIPT` lines in warning tone, and give their count in the summary ("2 install scripts run as root").
4. Show a badge "Always requires approval" when `alwaysApprove` (from D1, or G3 when it exists).
5. Replace the generic "why" sentence ("a pre/post /etc snapshot is taken") with a per-helper sentence:
   - etc-patch / pkg-*: snapshot;
   - fw-install: "rollback removes the installed file";
   - cert-op: "the private key stays in a root-only file";
   - kmod: "kernel code".
6. Approve/Deny stay reachable without scrolling: sticky footer on long reports.

**Check:** component tests with a pkg-local fixture (≈200 lines with 2 `SCRIPT` and 1 `BLOCK`), a fw-install fixture, and a plain etc-patch command.

### D6 Platform page and `PlatformInfo`

Matrix rows (from UserLevelAssistant `plans/CROSS_PLATFORM_PLAN.md`):

| OS | privilege | display | pkg | sandbox |
| :--- | :--- | :--- | :--- | :--- |
| Linux | `ula-tierc-broker` + deny-by-default polkit | Xvfb :99 + i3 | apt / pacman (+ inspected local installs) | Landlock + seccomp (fail closed) |
| FreeBSD | `ula-tierc-broker` (rc.d); `doas` only pinned-args Tier B | Xvfb :99 + i3 | pkg | Capsicum |
| OpenBSD | same | Xvfb :99 + i3 | pkg_add (unsigned only via allowlist) | pledge + unveil |
| macOS | `ula-tierc-broker` (launchd) | XQuartz :99 (Aqua optional) | `.pkg` via pkg-local (Homebrew TBD) | Seatbelt |
| Windows | `ulad-svc` (SCM) | separate session; console mode with input lock | winget download → pkg-local | no privileges on the `ula` token |

Also update the comments in `types.ts` (`privilege_backend: tierc-broker | ulad-svc`; `display_backend: xvfb_i3 | xquartz | aqua | rdp_session | console_locked`). Milestones: macOS and Windows stay `phase3` (post-MVP).

### D7 Preview fixtures (`src/lib/api/mock/fixtures.ts`)

Preview mode shows these to real users, so they must not show retired mechanisms:
- **Doctor checks:**
  - `sudoers validates` → "Tier C broker running, accepts UID ulad only";
  - `--repair-caps` (does not exist) → `sudo sh scripts/install.sh`;
  - vault `0600 root:root` → `0600 ulad`;
  - add "Landlock available (privileged helpers fail closed)" and "egress ruleset loaded incl. ICMP rules" (MVP Milestone 5 `ula doctor` items).
- **`privilege_backend`:** `'sudoers'` → `'tierc-broker'`.
- **DLP L5 detail:** "nftables drops every protocol from UID ula (TCP, UDP, ICMP except TTL 1, raw IP)".
- **Doctor page description:** "sudoers/doas" → "Tier C broker, doas (BSD)".

## 2. Existing `ulad` features without UI (need a Go route first)

| # | Go side (UserLevelAssistant) | Dashboard |
| :--- | :--- | :--- |
| G1 / D8 | ✅ both. `POST /api/secret/bind` `{name, target, ssid, domain?}`, `POST /api/secret/unbind` `{name, target?}`; bindings (name, target glob, SSID, EAP domain; no values) in `DaemonSnapshot.secret_bindings`; feature `vault_bind`. Same validation as `ula secret bind` (operator socket) | Vault: bindings table per secret, add/remove form, "unbound, cannot be used" warning |
| G2 / D9 | ✅ both. `GET /api/fetch-log` from `/var/lib/ula/fetch-ledger.tsv` (`[{sha256, url, time, task?}]`, URLs scrubbed, newest first, at most 500); feature `fetch_log` | "Downloads" card on the Changes page: what was downloaded, from where, and which task (from `task`; `PROVENANCE` still links installs to downloads) |
| G3 / D5.4 | ✅ Add `approval_reason` (`"always"` \| `"policy"`) and `pending_tool` to `TaskSnapshot`; keep `pending_command` unchanged (the CLI prints it) | Use them instead of the hard-coded list and the first-word parse |
| G4 | ✅ both. `GET /api/fetch-policy` `{mode, allowed_hosts, allowed_ports, allow_plain_http, max_bytes, package_proxy, source_hosts}`; feature `fetch_policy`. Read-only: set in `/etc/ula/config.toml` `[fetch]` | Policy page: read-only "Downloads" card showing what the AI may fetch |

Add each `FeatureId` to `types.ts` and `ulad`'s `capabilities.go` in the same change that adds the route (`docs/API_CONTRACT.md` rule).

## 3. Planned features from UserLevelAssistant's cross-platform plan (later)

Not for now; listed so the module structure leaves room for them.

- **D12 Windows accounts** (`CROSS_PLATFORM_PLAN.md` §4.9, ULA `b01910e`): `src/lib/domain/helpers.ts` calls `ulad-svc` the "Windows Tier C broker", but it also runs the administrator-only Tier B verbs (`usb-restart`, `minidump-headers`, `net-adapter`, `bt-radio`, `smart`, `mount-ctl`) without approval. Add `ula-tierb-svc` (runs `time-ctl`) to the catalog, and name both services in the Windows row of the Platform page.

- **Unsigned-package approval** (OpenBSD, `CROSS_PLATFORM_PLAN.md` §4.4.1): a third approval button, "Approve and add to allowlist"; an allowlist view (`ula pkg-allow list|remove`).
- **Operator takeover and phone use** (§4.7.2):
  - a "Take control" mode on the Display page while a task is paused;
  - browser pointer/keys go to the AI's display through `ulad`, audited, with an explicit "Resume AI";
  - a touch-friendly stream view and approval card for phones.
- **Console mode** (Windows, §4.7.1): a task state or event `local_interrupt` (Ctrl+Alt+Del at the machine). It must show as "Paused at the machine — resume?" and must not be confused with `paused_quota`.
- **Install-time choices** (§4.4.2, §4.12): show `offline_phase` and the macOS ICMP setting on the Platform/Doctor pages.

## 4. Order

1. ~~**D1–D7**~~ done.
2. ~~**G3 → D5.4**~~ done, pinned.
3. ~~**G1 → D8**~~ done (`397394f`), pinned. Closes UserLevelAssistant TODO "dashboard Vault page cannot bind".
4. ~~**G2 + G4 → D9**~~ done (PR #4), pinned.
5. ~~**G5 → D10**~~ done, pinned.
6. ~~**D11**~~ (egress text) done, pinned.
7. ~~**D13**~~ (task list refresh) done, pinned.
8. §3 when the corresponding platform work starts.
