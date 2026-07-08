Review the diff for structural issues that tests do not catch.

1. Read `.claude/skills/review/checklist.md`. If the file cannot be read, STOP and report the error.
2. Run `git diff origin/<base>` to get the full diff, scoped to feature changes against the freshly fetched base branch.
3. Apply the review checklist in two passes:
   - Pass 1, CRITICAL: SQL & Data Safety, LLM Output Trust Boundary
   - Pass 2, INFORMATIONAL: all remaining categories

## Confidence Calibration

Load the shared confidence calibration workflow before presenting findings:

```bash
{{BIN_DIR}}/gstack-skill-guidance -x review-confidence-calibration 2>/dev/null || echo "REVIEW_CONFIDENCE_CALIBRATION_ERROR"
```

Follow the printed scoring, display, finding-format, and calibration-learning rules exactly. If REVIEW_CONFIDENCE_CALIBRATION_ERROR prints, stop and report that the installed gstack runtime is incomplete.

## Design Review Lite

Check if the diff touches frontend files:

```bash
source <({{BIN_DIR}}/gstack-diff-scope <base> 2>/dev/null)
```

If `SCOPE_FRONTEND=false`, skip design review silently.

If `SCOPE_FRONTEND=true`:

1. Check for `DESIGN.md` or `design-system.md` in the repo root. If present, calibrate findings against it and do not flag patterns explicitly blessed there. If absent, use universal design principles.
2. Read `.claude/skills/review/design-checklist.md`. If it cannot be read, skip design review with: `Design checklist not found - skipping design review.`
3. Read each changed frontend file fully, not just diff hunks. Frontend files are identified by the patterns in the checklist.
4. Apply the design checklist. Classify findings as:
   - HIGH mechanical CSS fixes (`outline: none`, `!important`, `font-size < 16px`): AUTO-FIX
   - HIGH/MEDIUM judgment issues: ASK
   - LOW intent-based detections: `Possible - verify visually or run /design-review`
5. Include design findings under a `Design Review` header and merge them into the same Fix-First flow as code review findings.
6. Log the result:

```bash
{{BIN_DIR}}/gstack-review-log '{"skill":"design-review-lite","timestamp":"TIMESTAMP","status":"STATUS","findings":N,"auto_fixed":M,"commit":"COMMIT"}'
```

Substitute TIMESTAMP as ISO 8601, STATUS as `clean` if zero findings or `issues_found`, N as total findings, M as auto-fixed count, and COMMIT from `git rev-parse --short HEAD`.

Optional Codex design voice, automatic if available:

```bash
which codex 2>/dev/null && echo "CODEX_AVAILABLE" || echo "CODEX_NOT_AVAILABLE"
```

If Codex is available, run a lightweight design check on the diff:

```bash
TMPERR_DRL=$(mktemp /tmp/codex-drl-XXXXXXXX)
_REPO_ROOT=$(git rev-parse --show-toplevel) || { echo "ERROR: not in a git repo" >&2; exit 1; }
codex exec "Review the git diff on this branch. Run 7 litmus checks (YES/NO each): 1. Brand/product unmistakable in first screen? 2. One strong visual anchor present? 3. Page understandable by scanning headlines only? 4. Each section has one job? 5. Are cards actually necessary? 6. Does motion improve hierarchy or atmosphere? 7. Would design feel premium with all decorative shadows removed? Flag any hard rejections: 1. Generic SaaS card grid as first impression 2. Beautiful image with weak brand 3. Strong headline with no clear action 4. Busy imagery behind text 5. Sections repeating same mood statement 6. Carousel with no narrative purpose 7. App UI made of stacked cards instead of layout 5 most important design findings only. Reference file:line." -C "$_REPO_ROOT" -s read-only -c 'model_reasoning_effort="high"' --enable web_search_cached < /dev/null 2>"$TMPERR_DRL"
cat "$TMPERR_DRL" && rm -f "$TMPERR_DRL"
```

Use a 5-minute timeout. All Codex errors are non-blocking. On auth failure, timeout, or empty response, skip with a brief note and continue. Present Codex output under `CODEX (design):` and merge it with the checklist findings.

## Review Army

Load and run the ship-mode specialist review:

```bash
{{BIN_DIR}}/gstack-skill-guidance -x review-army -M ship 2>/dev/null || echo "REVIEW_ARMY_ERROR"
```

Follow the printed specialist dispatch, adaptive gating, JSON findings, quality score, red-team, and specialist-stats rules exactly. If REVIEW_ARMY_ERROR prints, stop and report that the installed gstack runtime is incomplete.

## Cross-Review Dedup

Load the ship-specific prior-review suppression rules before classifying findings:

```bash
{{BIN_DIR}}/gstack-skill-guidance -x ship-cross-review-dedup 2>/dev/null || echo "SHIP_CROSS_REVIEW_DEDUP_ERROR"
```

Follow the printed skipped-finding suppression rules exactly. If SHIP_CROSS_REVIEW_DEDUP_ERROR prints, stop and report that the installed gstack runtime is incomplete.

## Fix-First Flow

4. Classify each finding from the checklist pass, design review, and specialist review as AUTO-FIX or ASK using the Fix-First Heuristic in `checklist.md`. Critical findings lean ASK; informational findings lean AUTO-FIX.
5. Auto-fix every AUTO-FIX item. Apply each fix. Output one line per fix:

```text
[AUTO-FIXED] [file:line] Problem -> what you did
```

6. If ASK items remain, present them in one AskUserQuestion:
   - List each with number, severity, problem, and recommended fix.
   - Per-item options: A) Fix, B) Skip.
   - Include an overall RECOMMENDATION.
   - If three or fewer ASK items remain, individual AskUserQuestion calls are allowed.
7. After all fixes, auto and user-approved:
   - If any fixes were applied: commit fixed files by name using `git add <fixed-files> && git commit -m "fix: pre-landing review fixes"`, then STOP and tell the user to run `/ship` again to re-test.
   - If no fixes were applied because all ASK items were skipped or no issues were found: continue to Step 12.
8. Output:

```text
Pre-Landing Review: N issues - M auto-fixed, K asked (J fixed, L skipped)
```

If no issues were found:

```text
Pre-Landing Review: No issues found.
```

## Review Log Persistence

Persist the review result:

```bash
{{BIN_DIR}}/gstack-review-log '{"skill":"review","timestamp":"TIMESTAMP","status":"STATUS","issues_found":N,"critical":N,"informational":N,"quality_score":SCORE,"specialists":SPECIALISTS_JSON,"findings":FINDINGS_JSON,"commit":"'"$(git rev-parse --short HEAD)"'","via":"ship"}'
```

Substitute TIMESTAMP as ISO 8601, STATUS as `clean` if no issues or `issues_found` otherwise, and N values from the summary counts. The `via:"ship"` field distinguishes this from standalone `/review`.

- `quality_score`: PR Quality Score computed in Step 9.2. If specialists were skipped because the diff was small, use `10.0`.
- `specialists`: per-specialist stats from Step 9.2. Each considered specialist gets `{"dispatched":true/false,"findings":N,"critical":N,"informational":N}` when dispatched, or `{"dispatched":false,"reason":"scope|gated"}` when skipped.
- `findings`: per-finding records from checklist, design, and specialists. Include `{"fingerprint":"path:line:category","severity":"CRITICAL|INFORMATIONAL","action":"ACTION"}` where ACTION is `auto-fixed`, `fixed`, or `skipped`.

Save the review output. It goes into the PR body in Step 19.
