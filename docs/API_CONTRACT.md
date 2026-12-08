# ulad ↔ dashboard API contract

TypeScript source of truth: [`src/lib/api/types.ts`](../src/lib/api/types.ts). Field names must match the Go `json:"…"` tags exactly.

All responses pass through `writeScrubbedJSON` (DLP Layer 3). Mutating routes require the operator token: cookie `ula_operator_token`, `Authorization: Bearer`, or `X-ULA-Token`.

## 1. Implemented (MVP Milestone 1): `internal/webui/webui.go`

| Method | Path | Body / query | Response | Slice |
| :--- | :--- | :--- | :--- | :--- |
| GET | `/api/auth/status` | | `AuthStatus` | `auth.status` |
| POST | `/api/auth/login` | `{token}` | sets cookie | `auth.login` |
| POST | `/api/auth/logout` | | clears cookie | `auth.logout` |
| GET | `/api/tasks` | | `DaemonSnapshot` | `system.snapshot` |
| GET | `/api/task?id=` | | `TaskDetail` | `tasks.detail` |
| POST | `/api/ask` | `{goal}` | `TaskSnapshot` (202) | `tasks.submit` |
| POST | `/api/approve` | `{task_id, allow}` | `{ok}` | `tasks.approve` |
| POST | `/api/rollback` | `{task_id}` | `TaskSnapshot` | `tasks.rollback` |
| GET | `/api/export?task_id=` | | `application/gzip` | `tasks.exportUrl` |
| GET/POST | `/api/brain` | `BrainConfig` (api_key write-only) | `BrainConfig` | `brain.get/configure` |
| POST | `/api/secret` | `{name, value}` | `{ok, name}` | `vault.set` |
| POST | `/api/secret/rm` | `{name}` | `{removed}` | `vault.remove` |
| POST | `/api/pref` | `{key, value}` | prefs map | `prefs.set` |
| POST | `/api/gui` | `{tool: ula-see\|ula-gui, args}` | `GuiActionResult` | `display.action` |
| GET | `/stream.mjpeg`, `/stream.ts` | | stream / 503 | `display.*Url` |

## 2. Proposed (needed by planned modules)

Unknown routes on a Milestone-1 ulad fall through to `handleIndex` → 404, and the client treats that as "feature not available". Each new endpoint should also add its `FeatureId` to `/api/capabilities`.

| FeatureId | Method / path | Response type | Module | Milestone |
| :--- | :--- | :--- | :--- | :--- |
| *(all)* | GET `/api/capabilities` | `Capabilities` `{version, platform, features[]}` | shell | next |
| `events_sse` | GET `/api/events` (SSE, `data:` = `DaemonEvent` JSON) | `DaemonEvent` | daemon store | next |
| `quota_status` | GET `/api/quota` | `QuotaStatus` | Brain | M2 |
| `oauth_device` | POST `/api/oauth/device` `{provider}`, GET `/api/oauth/device?provider=` | `DeviceCodeFlow` | Brain | M2 |
| `dlp_status` | GET `/api/dlp` | `DlpStatus` | Vault | M2 |
| `etc_history` | GET `/api/etc-history`, GET `/api/etc-history/diff?hash=` | `EtcCommit[]`, `text/plain` | /etc history | M2 |
| `recipes` | GET `/api/recipes`, GET `/api/recipes/download?task_id=&format=sh\|ps1` | `Recipe[]`, file | Recipes | M2 |
| `helpers_inventory` | GET `/api/helpers` | `HelperStatus[]` | Helpers | M3 |
| `platform` | GET `/api/platform` | `PlatformInfo` | Platform | M4 |
| `doctor` | GET `/api/doctor` (= `ula doctor --json`) | `DoctorReport` | Doctor | M5 |
| `fact_cache` | *(reserved)* per-file KV view of `/var/lib/ula/context/*.kv` | — | Fact cache | — |

### Notes for the Go side

- **Capabilities** is the only change needed to start lighting up modules incrementally. A static list in `routes()` is enough.
- **SSE** should emit a full `{"type":"snapshot","data":…}` on connect, then deltas. The client falls back to polling on any error.
- **Doctor / helpers / platform** are read-only. They don't need operator auth, but they must still go through `writeScrubbedJSON`.
- **etc diff** must use `ula-etc-snapshot`'s sanitized history (secrets already masked), never raw `/etc`.
