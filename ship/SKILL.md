---
name: ship
preamble-tier: 4
version: 1.0.0
description: |
  Ship workflow: detect + merge base branch, run tests, review diff, bump VERSION,
  update CHANGELOG, commit, push, create PR. Use when asked to "ship", "deploy",
  "push to main", "create a PR", "merge and push", or "get it deployed".
  Proactively invoke this skill (do NOT push/PR directly) when the user says code
  is ready, asks about deploying, wants to push code up, or asks to create a PR. (gstack)
allowed-tools:
  - Bash
  - Read
  - Write
  - Edit
  - Grep
  - Glob
  - Agent
  - AskUserQuestion
  - WebSearch
triggers:
  - ship it
  - create a pr
  - push to main
  - deploy this
---
<!-- GENERATED from SKILL.md.tmpl; edit template; regenerate with bun run gen:skill-docs -->
## Preamble (run first)
Run: `source <(~/.claude/skills/gstack/bin/gstack-skill-start -s ship 2>/dev/null || .claude/skills/gstack/bin/gstack-skill-start -s ship 2>/dev/null || true)`

## Skill Invocation During Plan Mode
Follow the preamble command's `PLAN_MODE` output. Fallback: safe ops `$B`/`$D`/codex/`~/.gstack/`/plan files/artifact `open`; invoked skill starts Step 0; AskUserQuestion ends turn (else `## Decisions to confirm` or `BLOCKED — AskUserQuestion unavailable`); STOP stops; ExitPlanMode only fallback/completion/cancel; run `PLAN MODE EXCEPTION — ALWAYS RUN`.

## Runtime Guidance
Ask fallback before any prompt: run Runtime Guidance below first; if unavailable, AskUserQuestion tool_use only with D<N>, ELI10, stakes, `Recommendation: <choice> because <reason>`, Completeness/Boil the Lake N/10 or kind-note, `Pros / cons:` with >=2 ✅ and >=1 ❌ per option, `Net:`, and one literal `(recommended)` option label. Short labels; no hidden brief fields.
Run and follow output (stop on `*_ERROR`; obey `ARTIFACTS_SYNC_ACTION:`; continue otherwise): `~/.claude/skills/gstack/bin/gstack-skill-guidance -s ship 2>/dev/null || true`
Fallback closeout if helper unavailable: **DONE**/**DONE_WITH_CONCERNS**/**BLOCKED**/**NEEDS_CONTEXT** plus evidence; after repeated/security/unverified failure include `STATUS`/`REASON`/`ATTEMPTED`/`RECOMMENDATION`; telemetry last: `~/.claude/skills/gstack/bin/gstack-skill-complete -s "ship" -o "OUTCOME" -b "USED_BROWSE" 2>/dev/null || true`; before ExitPlanMode ensure `## GSTACK REVIEW REPORT` (try `~/.claude/skills/gstack/bin/gstack-skill-guidance -x plan-file-review-report`, else append "NO REVIEWS YET" rows). Voice fallback if Runtime Guidance unavailable: lead with the point and user outcome; cite files/functions/lines/commands/outputs/evals/real numbers; finish edge cases; user decides; avoid corporate/academic/PR/hype/filler tone, em dashes, and AI vocabulary.

## Step 0: Detect platform and base branch
Run: `BASE_BRANCH="$(~/.claude/skills/gstack/bin/gstack-base-branch 2>/dev/null || echo main)"; echo "$BASE_BRANCH"`; use as "the base branch". Order: GitHub/GitLab PR/MR target, repo default, `origin/HEAD`, `origin/main`, `origin/master`, `main`.

---



# Ship: automated release workflow

Run `/ship` end-to-end. Include uncommitted work, make routine choices, and end
with the PR URL.

Stop only for: base/default branch; unsafe merge conflicts; In-branch test failures
after triage; review ASK items; MINOR/MAJOR bumps; Greptile decision
points; coverage below threshold; NOT DONE plan items; plan verification
failure; TODOS.md organization questions.

Never stop for: uncommitted changes, MICRO/PATCH, CHANGELOG wording, commit
message approval, multi-file changesets, conservative TODO completion,
auto-fixable review findings, or in-threshold coverage gaps.

**Re-run behavior (idempotency):** every rerun repeats verification (tests,
evals, coverage, plan audit, review, adversarial review, VERSION/CHANGELOG,
TODOS, docs). Only mutations may no-op: already bumped VERSION, already pushed
branch, existing PR body update. Never skip a verification step because a prior
`/ship` run already performed it.

## Step 1: Pre-flight

1. If on base/default branch, abort: "You're on the base branch. Ship from a feature branch."
2. Run `git status` (never `-uall`); include uncommitted work without asking.
3. Run `git diff <base>...HEAD --stat` and `git log <base>..HEAD --oneline`.
4. Check review readiness:

## Review Readiness Dashboard

```bash
~/.claude/skills/gstack/bin/gstack-skill-guidance -x review-dashboard 2>/dev/null || echo "REVIEW_DASHBOARD_ERROR"
```

If Eng Review is not CLEAR, print: "No prior eng review found — ship will run
its own pre-landing review in Step 9." If diff stat tail is >200 lines, add the
large-diff note recommending `/plan-eng-review` or `/autoplan`. Missing CEO
Review is informational only. For frontend scope, run
`source <(~/.claude/skills/gstack/bin/gstack-diff-scope <base> 2>/dev/null)`;
if `SCOPE_FRONTEND=true` and no plan/live design review exists, mention that
Step 9 runs lite design review and `/design-review` is recommended later.
Continue without asking.

## Step 2: Distribution Pipeline Check

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x ship-distribution-pipeline 2>/dev/null || echo "SHIP_DISTRIBUTION_PIPELINE_ERROR"`

## Step 3: Merge the base branch (BEFORE tests)

```bash
git fetch origin <base> && git merge origin/<base> --no-edit
```

Resolve only simple conflicts (`VERSION`, `schema.rb`, CHANGELOG ordering).
Stop on complex or ambiguous conflicts. Continue silently if already up to date.

## Step 4: Test Framework Bootstrap

## Test Framework Bootstrap

```bash
~/.claude/skills/gstack/bin/gstack-skill-guidance -x test-bootstrap 2>/dev/null || echo "TEST_BOOTSTRAP_ERROR"
```

## Step 5: Run tests (on merged code)

Do not run `RAILS_ENV=test bin/rails db:migrate`; `bin/test-lane` handles
`db:test:prepare` for the lane DB.

Run suites in parallel, then read both outputs:

```bash
bin/test-lane 2>&1 | tee /tmp/ship_tests.txt &
npm run test 2>&1 | tee /tmp/ship_vitest.txt &
wait
```

On failure, apply ownership triage before stopping:

Load the detailed Test Failure Ownership Triage workflow:

```bash
~/.claude/skills/gstack/bin/gstack-skill-guidance -x test-failure-triage 2>/dev/null || echo "TEST_FAILURE_TRIAGE_ERROR"
```

Stop only if in-branch failures remain. If all failures were pre-existing and
handled, continue. If all pass, note counts briefly.

## Step 6: Eval Suites (conditional)

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x ship-eval-suites 2>/dev/null || echo "SHIP_EVAL_SUITES_ERROR"`

## Step 7: Test Coverage Audit

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x ship-coverage-audit 2>/dev/null || echo "SHIP_COVERAGE_AUDIT_ERROR"`

## Step 8: Plan Completion Audit

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x ship-plan-completion-audit 2>/dev/null || echo "SHIP_PLAN_COMPLETION_AUDIT_ERROR"`

## Step 8.1: Plan Verification

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x ship-plan-verification 2>/dev/null || echo "SHIP_PLAN_VERIFICATION_ERROR"`

Prior Learnings: run `~/.claude/skills/gstack/bin/gstack-skill-learnings search -s ship -H claude -B ~/.claude/skills/gstack/bin -q "release ship version changelog merge pr" 2>/dev/null || true`; follow output.

## Step 8.2: Scope Drift Detection

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x review-scope-drift 2>/dev/null || echo "SHIP_SCOPE_DRIFT_ERROR"`

## Step 9: Pre-Landing Review

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x ship-prelanding-review 2>/dev/null || echo "SHIP_PRELANDING_REVIEW_ERROR"`

## Step 10: Address Greptile review comments (if PR exists)

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x ship-greptile-review 2>/dev/null || echo "SHIP_GREPTILE_REVIEW_ERROR"`

## Step 11: Adversarial review (always-on)

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x ship-adversarial-step 2>/dev/null || echo "SHIP_ADVERSARIAL_STEP_ERROR"`

Capture Learnings: run `~/.claude/skills/gstack/bin/gstack-skill-learnings log -s ship -H claude -B ~/.claude/skills/gstack/bin 2>/dev/null || true`; follow output.



## Step 12: Version bump

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x ship-version-bump 2>/dev/null || echo "SHIP_VERSION_BUMP_ERROR"`

## Step 13: CHANGELOG (auto-generate)

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x ship-changelog-workflow 2>/dev/null || echo "SHIP_CHANGELOG_WORKFLOW_ERROR"`

## Step 14: TODOS.md (auto-update)

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x ship-todos-workflow 2>/dev/null || echo "SHIP_TODOS_WORKFLOW_ERROR"`

## Step 15: Commit (bisectable chunks)

### Step 15.0: WIP Commit Squash (continuous checkpoint mode only)

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x ship-wip-squash 2>/dev/null || echo "SHIP_WIP_SQUASH_ERROR"`

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x ship-bisectable-commits 2>/dev/null || echo "SHIP_BISECTABLE_COMMITS_ERROR"`

Host-specific co-author trailer for the final VERSION/CHANGELOG/TODOS commit:
`Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>`

Substitute this trailer for <HOST_CO_AUTHOR_TRAILER_FROM_LOADER>.

## Step 16: Verification Gate

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x ship-verification-gate 2>/dev/null || echo "SHIP_VERIFICATION_GATE_ERROR"`

## Step 17: Push

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x ship-push 2>/dev/null || echo "SHIP_PUSH_ERROR"`

## Step 18: Documentation sync (via subagent, before PR creation)

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x ship-finalization 2>/dev/null || echo "SHIP_FINALIZATION_ERROR"`

## Important Rules

- Tests, generated coverage tests, and pre-landing review are hard gates; stop on failures or unreadable review checklist.
- Never commit failing tests.
- Never force push; use regular `git push`.
- Do not ask for routine confirmations. Stop only for MINOR/MAJOR bumps, review ASK items, and Codex structured review [P1] findings on large diffs.
- Use 4-digit VERSION values, `YYYY-MM-DD` CHANGELOG dates, and bisectable logical commits.
- Mark TODO completions only when the diff clearly proves the work is done.
- Reply to Greptile with `greptile-triage.md` templates and evidence; never post vague replies.
- Re-run verification if code changed after Step 5 tests; never push without fresh evidence.
- User says `/ship`; next thing they see is the review, PR URL, and auto-synced docs.
