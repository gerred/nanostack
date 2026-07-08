# Autoplan Intake + Codex Preflight

## Phase 0: Intake + Restore Point

1. Capture a restore point before changing the plan:
   ```bash
   eval "$({{BIN_DIR}}/gstack-slug 2>/dev/null)"
   BRANCH=$(git rev-parse --abbrev-ref HEAD 2>/dev/null | tr '/' '-')
   DATETIME=$(date +%Y%m%d-%H%M%S)
   echo "RESTORE_PATH=$HOME/.gstack/projects/$SLUG/${BRANCH}-autoplan-restore-${DATETIME}.md"
   ```
2. Write the full original plan to `RESTORE_PATH` with header `# /autoplan Restore Point`, captured timestamp/branch/commit, re-run instructions, and verbatim `## Original Plan State`.
3. Prepend `<!-- /autoplan restore point: [RESTORE_PATH] -->` to the plan.
4. Read `CLAUDE.md`, `TODOS.md`, `git log -30`, and `git diff <base> --stat`.
5. Discover latest design doc: `ls -t ~/.gstack/projects/$SLUG/*-design-*.md 2>/dev/null | head -1`.
6. Detect UI scope with 2+ rendering terms: component, screen, form, button, modal, layout, dashboard, sidebar, nav, dialog. Exclude weak `page` alone and acronym `UI`.
7. Detect DX scope with 2+ developer terms: API, endpoint, REST, GraphQL, gRPC, webhook, CLI, command, flag, argument, terminal, shell, SDK, library, package, npm, pip, import, require, SKILL.md, skill template, Claude Code, MCP, agent, OpenClaw, action, developer docs, getting started, onboarding, integration, debug, implement, error message. Also trigger if the product is developer/agent-facing.
8. Read review skills from disk: `plan-ceo-review/SKILL.md`, `plan-eng-review/SKILL.md`, `plan-design-review/SKILL.md` only for UI scope, and `plan-devex-review/SKILL.md` only for DX scope.
9. Section skip list: when following loaded skills, skip sections already owned by /autoplan: Preamble, Completeness Principle, Search Before Building, Completion / Learning / Telemetry, Step 0 base branch, Review Readiness Dashboard, Plan File Review Report, Prerequisite Skill Offer, Outside Voice, Design Outside Voices.
10. Output: `Here's what I'm working with: [plan summary]. UI scope: [yes/no]. DX scope: [yes/no]. Loaded review skills from disk. Starting full review pipeline with auto-decisions.`

## Phase 0.5: Codex Auth + Version Preflight

Run once before Codex voices:

```bash
_TEL=$({{BIN_DIR}}/gstack-config get telemetry 2>/dev/null || echo off)
source {{BIN_DIR}}/gstack-codex-probe

if ! command -v codex >/dev/null 2>&1; then
  _gstack_codex_log_event "codex_cli_missing"
  echo "[codex-unavailable: binary not found] - proceeding with Claude subagent only"
  _CODEX_AVAILABLE=false
elif ! _gstack_codex_auth_probe >/dev/null; then
  _gstack_codex_log_event "codex_auth_failed"
  echo "[codex-unavailable: auth missing] - proceeding with Claude subagent only. Run \`codex login\` or set \$CODEX_API_KEY to enable dual-voice review."
  _CODEX_AVAILABLE=false
else
  _gstack_codex_version_check
  _CODEX_AVAILABLE=true
fi
```

If `_CODEX_AVAILABLE=false`, Phase 1-3.5 Codex voices record `[codex-unavailable]` in the degradation matrix and /autoplan completes with Claude subagent only.
