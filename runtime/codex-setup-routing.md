# Codex Setup And Routing

Load before any `/codex` mode runs.

## Step 0.4: Binary Check

```bash
CODEX_BIN=$(which codex 2>/dev/null || echo "")
[ -z "$CODEX_BIN" ] && echo "NOT_FOUND" || echo "FOUND: $CODEX_BIN"
```

If `NOT_FOUND`, stop: "Codex CLI not found. Install it: `npm install -g @openai/codex` or see https://github.com/openai/codex"

Also log:

```bash
_TEL=$({{BIN_DIR}}/gstack-config get telemetry 2>/dev/null || echo off)
source {{BIN_DIR}}/gstack-codex-probe 2>/dev/null && _gstack_codex_log_event "codex_cli_missing" 2>/dev/null || true
```

## Step 0.5: Auth Probe And Version Check

```bash
_TEL=$({{BIN_DIR}}/gstack-config get telemetry 2>/dev/null || echo off)
source {{BIN_DIR}}/gstack-codex-probe

if ! _gstack_codex_auth_probe >/dev/null; then
  _gstack_codex_log_event "codex_auth_failed"
  echo "AUTH_FAILED"
fi
_gstack_codex_version_check
```

If `AUTH_FAILED`, stop: "No Codex authentication found. Run `codex login` or set `$CODEX_API_KEY` / `$OPENAI_API_KEY`, then re-run this skill."

Pass through any `WARN:` line. Auth accepts `$CODEX_API_KEY`, `$OPENAI_API_KEY`, or `${CODEX_HOME:-~/.codex}/auth.json`. Update `bin/gstack-codex-probe` known-bad versions when Codex regresses; current stdin-deadlock entries are `0.120.0`, `0.120.1`, `0.120.2`.

## Step 0.6: Portable Roots

```bash
eval "$({{BIN_DIR}}/gstack-paths)"
```

All later bash uses `$PLAN_ROOT` and `$TMP_ROOT`, not hardcoded `~/.claude/plans` or `/tmp/codex-*`.

## Step 1: Detect Mode

1. `/codex review` or `/codex review <instructions>` -> Review mode.
2. `/codex challenge` or `/codex challenge <focus>` -> Challenge mode.
3. `/codex <anything else>` -> Consult mode with remaining text as prompt.
4. Bare `/codex` auto-detects:
   - Check diff: `git diff origin/<base> --stat 2>/dev/null | tail -1 || git diff <base> --stat 2>/dev/null | tail -1`.
   - If diff exists, AskUserQuestion: A) Review diff, B) Challenge diff, C) Something else.
   - If no diff, find a project-scoped plan: `ls -t "$PLAN_ROOT"/*.md 2>/dev/null | xargs grep -l "$(basename $(pwd))" 2>/dev/null | head -1`; otherwise use newest plan and warn "Note: this plan may be from a different project."
   - If a plan exists, offer to review it; otherwise ask what to ask Codex.

`--xhigh` anywhere in user input overrides all modes to `model_reasoning_effort="xhigh"` and must be removed from prompt text. Defaults: Review `high`, Challenge `high`, Consult `medium`.

## Shared Execution Contracts

- Model: do not hardcode. If user passes `-m`, pass it through to codex.
- Web search: include `--enable web_search_cached`.
- Cost: parse stderr `tokens used\nN`; display `Tokens: N`, else `Tokens: unknown`.
- Auth stderr: tell user to run `codex login`.
- Bash timeout: Review/Challenge 5 min, Consult 10 min.
- Inner `timeout 600` exit 124: hang block logs telemetry/learning and prints the stall guidance; no extra action needed.
- Empty response: tell user "Codex returned no response. Check stderr for errors."
- Session resume failure: delete session file and start fresh.
