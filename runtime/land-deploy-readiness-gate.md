## Pre-merge readiness gate

**This is the critical safety check before an irreversible merge.** The merge cannot
be undone without a revert commit. Gather ALL evidence, build a readiness report,
and get explicit user confirmation before proceeding.

Tell the user: "CI is green. Now I'm running readiness checks - this is the last gate before I merge. I'm checking code reviews, test results, documentation, and PR accuracy. Once you see the readiness report and approve, the merge is final."

Collect evidence for each check below. Track warnings (yellow) and blockers (red).

### 3.5a: Review staleness check

```bash
{{BIN_DIR}}/gstack-review-read 2>/dev/null
```

Parse the output. For each review skill (plan-eng-review, plan-ceo-review,
plan-design-review, design-review-lite, codex-review, review, adversarial-review,
codex-plan-review):

1. Find the most recent entry within the last 7 days.
2. Extract its `commit` field.
3. Compare against current HEAD: `git rev-list --count STORED_COMMIT..HEAD`

**Staleness rules:**
- 0 commits since review -> CURRENT
- 1-3 commits since review -> RECENT (yellow if those commits touch code, not just docs)
- 4+ commits since review -> STALE (red - review may not reflect current code)
- No review found -> NOT RUN

**Critical check:** Look at what changed AFTER the last review. Run:
```bash
git log --oneline STORED_COMMIT..HEAD
```
If any commits after the review contain words like "fix", "refactor", "rewrite",
"overhaul", or touch more than 5 files - flag as **STALE (significant changes
since review)**. The review was done on different code than what's about to merge.

**Also check for adversarial review (`codex-review`).** If codex-review has been run
and is CURRENT, mention it in the readiness report as an extra confidence signal.
If not run, note as informational (not a blocker): "No adversarial review on record."

### 3.5a-bis: Inline review offer

**We are extra careful about deploys.** If engineering review is STALE (4+ commits since)
or NOT RUN, offer to run a quick review inline before proceeding.

Use AskUserQuestion:
- **Re-ground:** "I noticed {the code review is stale / no code review has been run} on this branch. Since this code is about to go to production, I'd like to do a quick safety check on the diff before we merge. This is one of the ways I make sure nothing ships that shouldn't."
- **RECOMMENDATION:** Choose A for a quick safety check. Choose B if you want the full
  review experience. Choose C only if you're confident in the code.
- A) Run a quick review (~2 min) - I'll scan the diff for common issues like SQL safety, race conditions, and security gaps (Completeness: 7/10)
- B) Stop and run a full `/review` first - deeper analysis, more thorough (Completeness: 10/10)
- C) Skip the review - I've reviewed this code myself and I'm confident (Completeness: 3/10)

**If A (quick checklist):** Tell the user: "Running the review checklist against your diff now..."

Read the review checklist:
```bash
cat {{SKILL_ROOT}}/review/checklist.md 2>/dev/null || echo "Checklist not found"
```
Apply each checklist item to the current diff. This is the same quick review that `/ship`
runs in its Step 3.5. Auto-fix trivial issues (whitespace, imports). For critical findings
(SQL safety, race conditions, security), ask the user.

**If any code changes are made during the quick review:** Commit the fixes, then **STOP**
and tell the user: "I found and fixed a few issues during the review. The fixes are committed - run `/land-and-deploy` again to pick them up and continue where we left off."

**If no issues found:** Tell the user: "Review checklist passed - no issues found in the diff."

**If B:** **STOP.** "Good call - run `/review` for a thorough pre-landing review. When that's done, run `/land-and-deploy` again and I'll pick up right where we left off."

**If C:** Tell the user: "Understood - skipping review. You know this code best." Continue. Log the user's choice to skip review.

**If review is CURRENT:** Skip this sub-step entirely - no question asked.

### 3.5b: Test results

**Free tests - run them now:**

Read CLAUDE.md to find the project's test command. If not specified, use `bun test`.
Run the test command and capture the exit code and output.

```bash
bun test 2>&1 | tail -10
```

If tests fail: **BLOCKER.** Cannot merge with failing tests.

**E2E tests - check recent results:**

```bash
setopt +o nomatch 2>/dev/null || true  # zsh compat
ls -t ~/.gstack-dev/evals/*-e2e-*-$(date +%Y-%m-%d)*.json 2>/dev/null | head -20
```

For each eval file from today, parse pass/fail counts. Show:
- Total tests, pass count, fail count
- How long ago the run finished (from file timestamp)
- Total cost
- Names of any failing tests

If no E2E results from today: **WARNING - no E2E tests run today.**
If E2E results exist but have failures: **WARNING - N tests failed.** List them.

**LLM judge evals - check recent results:**

```bash
setopt +o nomatch 2>/dev/null || true  # zsh compat
ls -t ~/.gstack-dev/evals/*-llm-judge-*-$(date +%Y-%m-%d)*.json 2>/dev/null | head -5
```

If found, parse and show pass/fail. If not found, note "No LLM evals run today."

### 3.5c: PR body accuracy check

Read the current PR body:
```bash
gh pr view --json body -q .body
```

Read the current diff summary:
```bash
git log --oneline $(gh pr view --json baseRefName -q .baseRefName 2>/dev/null || echo main)..HEAD | head -20
```

Compare the PR body against the actual commits. Check for:
1. **Missing features** - commits that add significant functionality not mentioned in the PR
2. **Stale descriptions** - PR body mentions things that were later changed or reverted
3. **Wrong version** - PR title or body references a version that doesn't match VERSION file

If the PR body looks stale or incomplete: **WARNING - PR body may not reflect current
changes.** List what's missing or stale.

### 3.5d: Document-release check

Check if documentation was updated on this branch:

```bash
git log --oneline --all-match --grep="docs:" $(gh pr view --json baseRefName -q .baseRefName 2>/dev/null || echo main)..HEAD | head -5
```

Also check if key doc files were modified:
```bash
git diff --name-only $(gh pr view --json baseRefName -q .baseRefName 2>/dev/null || echo main)...HEAD -- README.md CHANGELOG.md ARCHITECTURE.md CONTRIBUTING.md CLAUDE.md VERSION
```

If CHANGELOG.md and VERSION were NOT modified on this branch and the diff includes
new features (new files, new commands, new skills): **WARNING - /document-release
likely not run. CHANGELOG and VERSION not updated despite new features.**

If only docs changed (no code): skip this check.

### 3.5e: Readiness report and confirmation

Tell the user: "Here's the full readiness report. This is everything I checked before merging."

Build the full readiness report:

```
╔══════════════════════════════════════════════════════════╗
║              PRE-MERGE READINESS REPORT                  ║
╠══════════════════════════════════════════════════════════╣
║                                                          ║
║  PR: #NNN - title                                        ║
║  Branch: feature -> main                                 ║
║                                                          ║
║  REVIEWS                                                 ║
║  ├─ Eng Review:    CURRENT / STALE (N commits) / -       ║
║  ├─ CEO Review:    CURRENT / - (optional)                ║
║  ├─ Design Review: CURRENT / - (optional)                ║
║  └─ Codex Review:  CURRENT / - (optional)                ║
║                                                          ║
║  TESTS                                                   ║
║  ├─ Free tests:    PASS / FAIL (blocker)                 ║
║  ├─ E2E tests:     52/52 pass (25 min ago) / NOT RUN     ║
║  └─ LLM evals:     PASS / NOT RUN                        ║
║                                                          ║
║  DOCUMENTATION                                           ║
║  ├─ CHANGELOG:     Updated / NOT UPDATED (warning)       ║
║  ├─ VERSION:       0.9.8.0 / NOT BUMPED (warning)        ║
║  └─ Doc release:   Run / NOT RUN (warning)               ║
║                                                          ║
║  PR BODY                                                 ║
║  └─ Accuracy:      Current / STALE (warning)             ║
║                                                          ║
║  WARNINGS: N  |  BLOCKERS: N                             ║
╚══════════════════════════════════════════════════════════╝
```

If there are BLOCKERS (failing free tests): list them and recommend B.
If there are WARNINGS but no blockers: list each warning and recommend A if
warnings are minor, or B if warnings are significant.
If everything is green: recommend A.

Use AskUserQuestion:

- **Re-ground:** "Ready to merge PR #NNN - '{title}' into {base}. Here's what I found."
  Show the report above.
- If everything is green: "All checks passed. This PR is ready to merge."
- If there are warnings: List each one in plain English. E.g., "The engineering review
  was done 6 commits ago - the code has changed since then" not "STALE (6 commits)."
- If there are blockers: "I found issues that need to be fixed before merging: {list}"
- **RECOMMENDATION:** Choose A if green. Choose B if there are significant warnings.
  Choose C only if the user understands the risks.
- A) Merge it - everything looks good (Completeness: 10/10)
- B) Hold off - I want to fix the warnings first (Completeness: 10/10)
- C) Merge anyway - I understand the warnings and want to proceed (Completeness: 3/10)

If the user chooses B: **STOP.** Give specific next steps:
- If reviews are stale: "Run `/review` or `/autoplan` to review the current code, then `/land-and-deploy` again."
- If E2E not run: "Run your E2E tests to make sure nothing is broken, then come back."
- If docs not updated: "Run `/document-release` to update CHANGELOG and docs."
- If PR body stale: "The PR description doesn't match what's actually in the diff - update it on GitHub."

If the user chooses A or C: Tell the user "Merging now." Continue to Step 4.
