# ulad ↔ dashboard API contract

TypeScript source of truth: [`src/lib/api/types.ts`](../src/lib/api/types.ts). Field names must match the Go `json:"…"` tags exactly.

Secret bindings: `target` is stored and returned relative to `/etc` (a leading `/etc/` is stripped) and may be a glob. Removing a secret also removes its bindings.

All responses pass through `writeScrubbedJSON` (DLP Layer 3). Mutating routes require the operator token: cookie `ula_operator_token`, `Authorization: Bearer`, or `X-ULA-Token`.

## 1. Implemented: `internal/webui/` in UserLevelAssistant

| Method | Path | Body / query | Response | Slice |
| :--- | :--- | :--- | :--- | :--- |
| GET | `/api/auth/status` | | `AuthStatus` | `auth.status` |
| POST | `/api/auth/login` | `{token}` | sets cookie | `auth.login` |
| POST | `/api/auth/logout` | | clears cookie | `auth.logout` |
| GET | `/api/tasks` | | `DaemonSnapshot` (with `secret_bindings` when `vault_bind`; `internal_secret_names` from ulad `a569c60`, no feature flag: missing means older ulad) | `system.snapshot` |
| GET | `/api/task?id=` | | `TaskDetail` | `tasks.detail` |
| POST | `/api/ask` | `{goal}` | `TaskSnapshot` (202) | `tasks.submit` |
| POST | `/api/approve` | `{task_id, allow, reason?}` (`reason` when `deny_reason`, only with `allow: false`: the task goes on; at most 500 characters) | `{ok}` | `tasks.approve` |
| POST | `/api/rollback` | `{task_id}` | `TaskSnapshot` | `tasks.rollback` |
| GET | `/api/export?task_id=` | | `application/gzip` | `tasks.exportUrl` |
| GET/POST | `/api/brain` | `BrainConfig` (api_key write-only) | `BrainConfig` | `brain.get/configure` |
| POST | `/api/secret` | `{name, value}` | `{ok, name}` | `vault.set` |
| POST | `/api/secret/rm` | `{name}` | `{removed}` | `vault.remove` |
| POST | `/api/secret/bind` | `{name, target, ssid, domain?}` (`eap_domain` accepted as an alias) | `{ok, binding: SecretBinding}`; `404` no such secret, `400` invalid field (text = reason). Feature `vault_bind` | `vault.bind` |
| POST | `/api/secret/unbind` | `{name, target?}` (no target: all of that secret's bindings) | `{removed: n, name}` | `vault.unbind` |
| POST | `/api/pref` | `{key, value}` | prefs map | `prefs.set` |
| GET | `/api/fetch-log` | | `FetchLogEntry[]` `{sha256, url, time, task?}`, newest first, at most 500. Feature `fetch_log` | `fetch.log` |
| GET | `/api/fetch-policy` | | `FetchPolicy` (read-only; set in `/etc/ula/config.toml` `[fetch]`). Feature `fetch_policy` | `fetch.policy` |
| POST | `/api/gui` | `{tool: ula-see\|ula-gui, args}` | `GuiActionResult` | `display.action` |
| GET | `/stream.mjpeg`, `/stream.ts` | | stream / 503 | `display.*Url` |
| GET | `/api/capabilities` | | `Capabilities` `{version, platform, features[]}` | `system.capabilities` |
| GET | `/api/events` | | SSE: `data:` = `{"type":"snapshot","data":DaemonSnapshot}` on connect and on every change, `: keep-alive` comments every 15 s | `system.subscribe` |

## 2. Proposed (needed by planned modules)

Unknown routes on a Milestone-1 ulad fall through to `handleIndex` → 404, and the client treats that as "feature not available". Each new endpoint should also add its `FeatureId` to `/api/capabilities`.

| FeatureId | Method / path | Response type | Module | Milestone |
| :--- | :--- | :--- | :--- | :--- |
| `quota_status` | GET `/api/quota` | `QuotaStatus` | Brain | M2 |
| `oauth_device` | POST `/api/oauth/device` `{provider}`, GET `/api/oauth/device?provider=` | `DeviceCodeFlow` | Brain | M2 |
| `dlp_status` | GET `/api/dlp` | `DlpStatus` | Vault | M2 |
| `etc_history` | GET `/api/etc-history`, GET `/api/etc-history/diff?hash=` | `EtcCommit[]`, `text/plain` | /etc history | M2 |
| `recipes` | GET `/api/recipes`, GET `/api/recipes/download?task_id=&format=sh\|ps1` | `Recipe[]`, file | Recipes | M2 |
| `helpers_inventory` | GET `/api/helpers` | `HelperCatalog` (helpers, and what asks for approval) | Helpers, Policy, Overview, approval card | M3 |
| `platform` | GET `/api/platform` | `PlatformInfo` | Platform | M4 |
| `doctor` | GET `/api/doctor` (= `ula doctor --json`) | `DoctorReport` | Doctor | M5 |
| `fact_cache` | *(reserved)* per-file KV view of `/var/lib/ula/context/*.kv` | — | Fact cache | — |

### Notes for the Go side

- **Capabilities** (`internal/webui/capabilities.go`): add a module's `FeatureId` there in the same change that adds its route.
- **SSE** (`internal/webui/events.go`) currently sends full snapshots only (on connect and whenever the snapshot changes); `task`/`audit`/`quota` deltas are future work. The client falls back to polling on any error, and on a stream that has not opened after 5 s. While the stream is open it still fetches `/api/tasks` every 30 s, because `: keep-alive` comments are invisible to page code and a stalled connection would otherwise go unnoticed.
- **Doctor / helpers / platform** are read-only. They don't need operator auth, but they must still go through `writeScrubbedJSON`.
- **etc diff** must use `ula-etc-snapshot`'s sanitized history (secrets already masked), never raw `/etc`.
