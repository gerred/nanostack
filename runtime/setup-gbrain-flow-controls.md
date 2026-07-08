# Setup GBrain Flow Controls

Load this before Step 1. It governs shortcut routing, Step 2 path selection,
Step 6 repo policy, telemetry, and hard safety rules.

## User-invocable shortcuts

Parse prose directly; no dispatcher:

- `/setup-gbrain` - full flow (default).
- `/setup-gbrain --repo` - only flip the per-remote policy for the current repo.
- `/setup-gbrain --switch` - only migrate the engine between PGLite and Supabase.
- `/setup-gbrain --resume-provision <ref>` - resume Supabase auto-provision polling.
- `/setup-gbrain --cleanup-orphans` - list/delete in-flight Supabase projects.

## Step 2: Pick a path

Ask only if Step 1 finds no working config and no shortcut flag. If
`gbrain_mcp_mode=remote-http`, skip to Step 5a verification, then Step 6.

AskUserQuestion title: "Where should your brain live?"

Present relevant options:

- **1 - Supabase existing URL.** Paste Session Pooler URL. Warn that local
  Claude Code gets full read/write access to the shared cloud brain; choose
  PGLite if that is too much trust.
- **2a - Supabase auto-provision.** Needs Supabase PAT (~90s). Best shared brain.
- **2b - Supabase manual.** User creates project, then pastes URL.
- **3 - PGLite local.** No accounts, ~30s, isolated to this Mac.
- **4 - Remote gbrain MCP.** Register HTTP MCP URL + bearer token, no local DB.
- **Switch** (only if Step 1 detected an existing engine): "You already have
  a `<engine>` brain. Migrate it to the other engine?" Runs
  `timeout 180s gbrain migrate --to <other>` (D9).

Do NOT silently pick; ask.

## Step 6: Per-remote policy

If in a git repo with `origin`, check:

```bash
current_tier=$({{BIN_DIR}}/gstack-gbrain-repo-policy get)
```

Branches:

- `read-write` imports this repo with `gbrain import "$(pwd)" --no-embed`,
  then starts `gbrain embed --stale &`.
- `read-only` skips import.
- `deny` does nothing.
- `unset` asks: "How should `<normalized-remote>` interact with gbrain?"
  Options: `read-write` (search/write), `read-only` (search only), `deny`,
  `skip-for-now` (do not persist; ask next time).

On persisted answers:

```bash
{{BIN_DIR}}/gstack-gbrain-repo-policy set "$REMOTE" "$TIER"
```

Then import iff `read-write`.

If outside a git repo or no origin remote, skip with a note. For
`/setup-gbrain --repo`, execute ONLY Step 6 and exit.

## Telemetry

At exit, log only SAFE categorical values; no free-form secrets, URL, or PAT.

- `scenario`: `supabase-existing` | `supabase-auto-provision` |
  `supabase-manual` | `pglite-local` | `switch-to-supabase` |
  `switch-to-pglite` | `repo-flip-only` | `cleanup-orphans` |
  `resume-provision`
- `install_performed`: `yes` | `no` (D5 reuse) | `skipped`
- `mcp_registered`: `yes` | `no` | `claude-missing`
- `trust_tier_set`: `read-write` | `read-only` | `deny` |
  `skip-for-now` | `n/a`

Never pass `SUPABASE_ACCESS_TOKEN`, `DB_PASS`, `GBRAIN_POOLER_URL`,
`GBRAIN_DATABASE_URL`, or any `postgresql://` substring to telemetry.

## Important rules

- **Secrets:** PAT, DB_PASS, pooler URL are env-var only: never argv/logs. Only
  `gbrain init` persists the pooler URL in `~/.gbrain/config.json` mode 0600.
- **STOP points are hard:** unhealthy doctor, D19 PATH shadow, D9 migrate
  timeout, smoke test failure.
- **Concurrent-run lock:** at start, `mkdir ~/.gstack/.setup-gbrain.lock.d`.
  If it fails, abort with: "Another `/setup-gbrain` instance is running. Wait
  for it, or `rm -rf ~/.gstack/.setup-gbrain.lock.d` if you're sure it's
  stale." Release on normal exit and SIGINT.
- **CLAUDE.md is the audit trail:** always update it in Step 8 after success.
