---
name: land-and-deploy
preamble-tier: 4
version: 1.0.0
description: |
  Land and deploy workflow: merge the PR, wait for CI/deploy, verify production via
  canary checks. Takes over after /ship creates the PR. Use for "merge", "land",
  "deploy", "merge and verify", "land it", or "ship it to production". (gstack)
allowed-tools:
  - Bash
  - Read
  - Write
  - Glob
  - AskUserQuestion
triggers:
  - merge and deploy
  - land the pr
  - ship to production
---
<!-- GENERATED from SKILL.md.tmpl; edit template; regenerate with bun run gen:skill-docs -->
## Preamble (run first)
Run: `source <(~/.claude/skills/gstack/bin/gstack-skill-start -s land-and-deploy 2>/dev/null || .claude/skills/gstack/bin/gstack-skill-start -s land-and-deploy 2>/dev/null || true)`

## Skill Invocation During Plan Mode
Follow the preamble command's `PLAN_MODE` output. Fallback: safe ops `$B`/`$D`/codex/`~/.gstack/`/plan files/artifact `open`; invoked skill starts Step 0; AskUserQuestion ends turn (else `## Decisions to confirm` or `BLOCKED — AskUserQuestion unavailable`); STOP stops; ExitPlanMode only fallback/completion/cancel; run `PLAN MODE EXCEPTION — ALWAYS RUN`.

## Runtime Guidance
Ask fallback before any prompt: run Runtime Guidance below first; if unavailable, AskUserQuestion tool_use only with D<N>, ELI10, stakes, `Recommendation: <choice> because <reason>`, Completeness/Boil the Lake N/10 or kind-note, `Pros / cons:` with >=2 ✅ and >=1 ❌ per option, `Net:`, and one literal `(recommended)` option label. Short labels; no hidden brief fields.
Run and follow output (stop on `*_ERROR`; obey `ARTIFACTS_SYNC_ACTION:`; continue otherwise): `~/.claude/skills/gstack/bin/gstack-skill-guidance -s land-and-deploy 2>/dev/null || true`
Fallback closeout if helper unavailable: **DONE**/**DONE_WITH_CONCERNS**/**BLOCKED**/**NEEDS_CONTEXT** plus evidence; after repeated/security/unverified failure include `STATUS`/`REASON`/`ATTEMPTED`/`RECOMMENDATION`; telemetry last: `~/.claude/skills/gstack/bin/gstack-skill-complete -s "land-and-deploy" -o "OUTCOME" -b "USED_BROWSE" 2>/dev/null || true`; before ExitPlanMode ensure `## GSTACK REVIEW REPORT` (try `~/.claude/skills/gstack/bin/gstack-skill-guidance -x plan-file-review-report`, else append "NO REVIEWS YET" rows). Voice fallback if Runtime Guidance unavailable: lead with the point and user outcome; cite files/functions/lines/commands/outputs/evals/real numbers; finish edge cases; user decides; avoid corporate/academic/PR/hype/filler tone, em dashes, and AI vocabulary.

## SETUP (run before browse commands)
`$B` will be the browser CLI command. This discovers the compiled browser binary and prints `READY: <path>` (exports `B=<path>`) or `NEEDS_SETUP`; stop on NEEDS_SETUP.
```bash
_ROOT=$(git rev-parse --show-toplevel 2>/dev/null || true)
source <(~/.claude/skills/gstack/bin/gstack-skill-browse-setup -s 2>/dev/null || { [ -n "$_ROOT" ] && [ -x "$_ROOT/bin/gstack-skill-browse-setup" ] && "$_ROOT/bin/gstack-skill-browse-setup" -s 2>/dev/null; } || printf '%s\n' 'echo NEEDS_SETUP' 'export _GSTACK_BROWSE_STATUS=NEEDS_SETUP' 'unset B')
```
If `NEEDS_SETUP`: ask "gstack browse needs a one-time build (~10 seconds). OK to proceed?" then STOP. With approval run `cd "$_GSTACK_SKILL_DIR" && ./setup`; if setup lacks `bun`, run `~/.claude/skills/gstack/bin/gstack-skill-browse-setup -g`, follow output, rerun.

## Step 0: Detect platform and base branch
Run: `BASE_BRANCH="$(~/.claude/skills/gstack/bin/gstack-base-branch 2>/dev/null || echo main)"; echo "$BASE_BRANCH"`; use as "the base branch". Order: GitHub/GitLab PR/MR target, repo default, `origin/HEAD`, `origin/main`, `origin/master`, `main`.

---

**If the platform detected above is GitLab or unknown:** STOP with: "GitLab support for /land-and-deploy is not yet implemented. Run `/ship` to create the MR, then merge manually via the GitLab web UI." Do not proceed.

# /land-and-deploy - merge, deploy, verify

Act as release engineer. `/ship` creates the PR; this skill merges it, waits for
deploy, verifies production once, and reports a clear verdict.

## Arguments
- `/land-and-deploy` — auto-detect PR from current branch, no post-deploy URL
- `/land-and-deploy <url>` — auto-detect PR, verify deploy at this URL
- `/land-and-deploy #123` — specific PR number
- `/land-and-deploy #123 <url>` — specific PR + verification URL

## Non-interactive philosophy (like /ship) — with one critical gate

Proceed without routine confirmation, but stop for: Step 1.5 first-run dry-run;
Step 3.5 readiness gate; missing GitHub auth; no PR; CI failure; merge
conflicts; merge permission denial; deploy failure; production health failure.
Never stop just to choose merge method or acknowledge timeout warnings.

## Voice & Tone

Narrate current action, explain why before asking, name apps/checks/URLs/timing,
and treat production as high stakes. First run is teacher mode; later runs are
concise.

## Step 1: Pre-flight

Tell the user: "Starting deploy sequence. First, let me make sure everything is connected and find your PR."

1. Check GitHub CLI auth:
```bash
gh auth status
```
If unauthenticated, STOP and tell the user to run `gh auth login`.

2. Parse args: optional `#NNN` PR and optional verification URL.

3. If no PR number, detect from current branch:
```bash
gh pr view --json number,state,title,url,mergeStateStatus,mergeable,baseRefName,headRefName
```

4. Tell the user what you found: "Found PR #NNN — '{title}' (branch → base)."

5. Validate state:
   - No PR: STOP, tell user to run `/ship` first.
   - `MERGED`: nothing to deploy; suggest `/canary <url>` if verification is needed.
   - `CLOSED`: STOP, ask user to reopen on GitHub.
   - If `state` is `OPEN`: continue.

## Step 1.5: First-run dry-run validation

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x land-deploy-first-run 2>/dev/null || echo "LAND_DEPLOY_FIRST_RUN_ERROR"`

## Step 2: Pre-merge checks

Tell the user: "Checking CI status and merge readiness..."

```bash
gh pr checks --json name,state,status,conclusion
```

If required checks fail, STOP and list them. If pending, wait in Step 3. If all
pass or none are required, say "CI passed" and skip to Step 4.

```bash
gh pr view --json mergeable -q .mergeable
```
If `CONFLICTING`, STOP and tell the user to resolve conflicts and rerun.

## Step 3: Wait for CI (if pending)

```bash
gh pr checks --watch --fail-fast
```

Record the CI wait time for the deploy report.

If CI passes, continue. If it fails or exceeds 15 minutes, STOP with failures or
stuck-run guidance.

## Step 3.4: VERSION drift detection (workspace-aware ship)

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x land-deploy-version-drift 2>/dev/null || echo "LAND_DEPLOY_VERSION_DRIFT_ERROR"`

## Step 3.5: Pre-merge readiness gate

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x land-deploy-readiness-gate 2>/dev/null || echo "LAND_DEPLOY_READINESS_GATE_ERROR"`

## Step 4: Merge the PR

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x land-deploy-merge 2>/dev/null || echo "LAND_DEPLOY_MERGE_ERROR"`

## Step 5-9: Deploy execution, canary, revert, and report

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x land-deploy-execution 2>/dev/null || echo "LAND_DEPLOY_EXECUTION_ERROR"`

## Step 10: Suggest follow-ups

After the deploy report: for `DEPLOYED AND VERIFIED`, say changes are live and
verified. For `DEPLOYED (UNVERIFIED)`, say merged/deploying but manual check is
needed. For `REVERTED`, say the merge was reverted and the PR branch remains.
Suggest `/canary <url>`, `/benchmark <url>`, or `/document-release` when
relevant.

## Important Rules

- Never force push; use `gh pr merge`.
- Never skip CI.
- Auto-detect PR, merge method, deploy strategy, project type, queues, and staging.
- Poll CI/deploy with backoff and reasonable timeouts.
- Offer revert plainly at failure points.
- `/land-and-deploy` verifies once; `/canary` handles extended monitoring.
- Delete the feature branch after merge via `--delete-branch`.
- First run teaches; subsequent runs stay brief.
