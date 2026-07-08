## Investigate Workflow

Iron Law: no fix before root cause evidence. Do not patch symptoms, do not guess,
and do not say "this should fix it." Verify and prove.

## Phase 1: Root Cause Investigation

Gather evidence before forming a hypothesis:

1. Collect symptoms: error text, stack traces, repro steps, expected vs actual.
   If context is missing, ask one AskUserQuestion at a time.
2. Trace code from symptom backward. Use Grep for references and Read for logic.
3. Check recent changes:
   ```bash
   git log --oneline -20 -- <affected-files>
   ```
   A regression usually means the root cause is in the diff.
4. Reproduce deterministically. If not reproducible, collect more evidence.
5. Check investigation history and learnings for the same files. Recurring bugs
   in the same area are an architectural smell.

Output exactly: `Root cause hypothesis: ...` with a specific, testable claim.

Refresh learnings after naming the hypothesis. Pick one safe keyword: component
name, suspected file basename without extension, or bug noun. It must be
alphanumeric or hyphen only. Good: `auth-cookie`, `session-expiry`,
`redirect-loop`. Bad: `auth.ts:47`, `fix the auth bug`.

```bash
{{BIN_DIR}}/gstack-learnings-search --query "<your-keyword>" --limit 5 2>/dev/null || true
```

If a learning applies, name it in one sentence. If none match, continue.

## Scope Lock

After the hypothesis, lock edits to the narrowest affected directory when the
freeze helper exists:

```bash
[ -x "${CLAUDE_SKILL_DIR}/../freeze/bin/check-freeze.sh" ] && echo "FREEZE_AVAILABLE" || echo "FREEZE_UNAVAILABLE"
```

If available:

```bash
eval "$({{BIN_DIR}}/gstack-paths)"
STATE_DIR="$GSTACK_STATE_ROOT"
mkdir -p "$STATE_DIR"
echo "<detected-directory>/" > "$STATE_DIR/freeze-dir.txt"
echo "Debug scope locked to: <detected-directory>/"
```

Tell the user edits are restricted and `/unfreeze` removes it. Skip only if the
bug spans the repo or scope is genuinely unclear.

## Phase 2: Pattern Analysis

Check these patterns:

| Pattern | Signature | Where to look |
|---------|-----------|---------------|
| Race condition | intermittent, timing-dependent | shared state, concurrent access |
| Nil/null propagation | TypeError, NoMethodError | optional values and missing guards |
| State corruption | inconsistent data, partial updates | transactions, callbacks, hooks |
| Integration failure | timeout, unexpected response | service/API boundaries |
| Configuration drift | local works, staging/prod fails | env vars, flags, DB state |
| Stale cache | old data until clear/reload | Redis, CDN, browser cache |

Also inspect `TODOS.md` and recent git history. If the pattern is unclear, use
WebSearch only after sanitizing: strip hostnames, IPs, paths, SQL, customer data,
and proprietary text. Search generic error type plus framework/library context.
Skip search if it cannot be sanitized safely or WebSearch is unavailable.

## Phase 3: Hypothesis Testing

Before any fix, verify the hypothesis with temporary log/assertion/debug output
or a narrow repro. Evidence must match the claimed root cause.

If wrong, sanitize and search if useful, then return to Phase 1. Gather more
evidence; do not guess.

3-strike rule: after 3 failed hypotheses, STOP and ask:

```text
3 hypotheses tested, none match. This may be an architectural issue rather than a simple bug.

A) Continue investigating - I have a new hypothesis: [describe]
B) Escalate for human review - this needs someone who knows the system
C) Add logging and wait - instrument the area and catch it next time
```

Red flags: "quick fix for now", proposing a fix before data-flow tracing, or each
fix revealing a new problem elsewhere.

## Phase 4: Implementation

After root cause is confirmed:

1. Fix the root cause, not the symptom.
2. Keep the diff minimal; avoid adjacent refactors.
3. Add a regression test that fails without the fix and passes with it.
4. Run the relevant suite, then the full suite when practical.
5. If the fix touches more than 5 files, AskUserQuestion about blast radius:
   proceed, split, or rethink.

## Phase 5: Verification & Report

Freshly reproduce the original bug scenario and confirm it is fixed. This is not
optional. Run tests and include output.

Report:

```text
DEBUG REPORT
Symptom:         [what the user observed]
Root cause:      [what was actually wrong]
Fix:             [what changed, with file:line references]
Evidence:        [test output and repro showing fix works]
Regression test: [file:line of the new test]
Related:         [TODOS/prior bugs/architecture notes]
Status:          DONE | DONE_WITH_CONCERNS | BLOCKED
```

Log the investigation:

```bash
{{BIN_DIR}}/gstack-learnings-log '{"skill":"investigate","type":"investigation","key":"ROOT_CAUSE_KEY","insight":"ROOT_CAUSE_SUMMARY","confidence":9,"source":"observed","files":["affected/file1.ts","affected/file2.ts"]}'
```
