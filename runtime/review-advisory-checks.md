## Review Advisory Checks And Persistence

Load this section once after Step 3. It preserves non-core checks that enrich
the review without changing the critical review pass.

## Step 3.4: Workspace-Aware Queue Status (advisory)

Check whether this PR's claimed VERSION still points at a free slot in the
queue. Advisory only: never block review; just inform the reviewer about
landing-order risk.

```bash
BRANCH_VERSION=$(git show HEAD:VERSION 2>/dev/null | tr -d '\r\n[:space:]' || echo "")
BASE_BRANCH=$(gh pr view --json baseRefName -q .baseRefName 2>/dev/null || echo main)
BASE_VERSION=$(git show origin/$BASE_BRANCH:VERSION 2>/dev/null | tr -d '\r\n[:space:]' || echo "")
QUEUE_JSON=$(bun run bin/gstack-next-version \
  --base "$BASE_BRANCH" \
  --bump patch \
  --current-version "$BASE_VERSION" 2>/dev/null || echo '{"offline":true}')
NEXT_SLOT=$(echo "$QUEUE_JSON" | jq -r '.version // empty')
CLAIMED_COUNT=$(echo "$QUEUE_JSON" | jq -r '.claimed | length // 0')
OFFLINE=$(echo "$QUEUE_JSON" | jq -r '.offline // false')
```

- If `OFFLINE=true`: skip this section; there is no signal to report.
- Otherwise, include one line in the review output:
  `Version claimed: v<BRANCH_VERSION>. Queue: <CLAIMED_COUNT> PR(s) ahead. <VERDICT>`
- `VERDICT` is `Slot free` if `BRANCH_VERSION >= NEXT_SLOT`; otherwise:
  `⚠ queue moved — rerun /ship to reconcile v<BRANCH_VERSION> → v<NEXT_SLOT>`.

## Step 3.5: Slop Scan (advisory)

Run a slop scan on changed files to catch AI code-quality issues such as empty
catches, redundant `return await`, and overcomplicated abstractions:

```bash
bun run slop:diff origin/<base> 2>/dev/null || true
```

If findings are reported, include them in the review output as informational
diagnostics. Slop findings are advisory, never blocking. If `slop:diff` is not
available, skip this step silently.

## Step 5.5: TODOS Cross-Reference

Read `TODOS.md` in the repository root if it exists. Cross-reference the PR
against open TODOs:

- Does this PR close any open TODOs? If yes, note: `This PR addresses TODO: <title>`.
- Does this PR create work that should become a TODO? If yes, flag it as an informational finding.
- Are there related TODOs that provide context for this review? If yes, reference them when discussing related findings.

If `TODOS.md` does not exist, skip this step silently.

## Step 5.6: Documentation Staleness Check

Cross-reference the diff against documentation files. For each root Markdown
file such as `README.md`, `ARCHITECTURE.md`, `CONTRIBUTING.md`, or `CLAUDE.md`:

1. Check if code changes in the diff affect features, components, or workflows
   described in that doc file.
2. If the doc file was not updated in this branch but the code it describes was
   changed, flag an INFORMATIONAL finding:
   `Documentation may be stale: [file] describes [feature/component] but code changed in this branch. Consider running /document-release.`

This is informational only, never critical. The fix action is `/document-release`.
If no documentation files exist, skip this step silently.

## Step 5.8: Persist Eng Review Result

After all review passes complete, persist the final `/review` outcome so `/ship`
can recognize that Eng Review was run on this branch.

Run:

```bash
{{BIN_DIR}}/gstack-review-log '{"skill":"review","timestamp":"TIMESTAMP","status":"STATUS","issues_found":N,"critical":N,"informational":N,"quality_score":SCORE,"specialists":SPECIALISTS_JSON,"findings":FINDINGS_JSON,"commit":"COMMIT"}'
```

Substitute:

- `TIMESTAMP`: ISO 8601 datetime.
- `STATUS`: `"clean"` if there are no remaining unresolved findings after Fix-First handling and adversarial review; otherwise `"issues_found"`.
- `issues_found`: total remaining unresolved findings.
- `critical`: remaining unresolved critical findings.
- `informational`: remaining unresolved informational findings.
- `quality_score`: the PR Quality Score computed in Step 4.6. If specialists were skipped because the diff was small, use `10.0`.
- `specialists`: per-specialist stats object. Each considered specialist gets `{"dispatched":true/false,"findings":N,"critical":N,"informational":N}` if dispatched, or `{"dispatched":false,"reason":"scope|gated"}` if skipped. Include Design specialist.
- `findings`: array of per-finding records from Step 5. For each finding from the critical pass and specialists, include `{"fingerprint":"path:line:category","severity":"CRITICAL|INFORMATIONAL","action":"ACTION"}`. `ACTION` is `"auto-fixed"`, `"fixed"` after user approval, or `"skipped"` when the user chose Skip. Suppressed findings from Step 5.0 are not included because they were already recorded in a prior review entry.
- `COMMIT`: output of `git rev-parse --short HEAD`.

If the review exits early before a real review completes, for example no diff
against the base branch, do not write this entry.
