## Output Structure

```
~/.gstack/projects/$SLUG/designs/design-audit-{YYYYMMDD}/
├── design-audit-{domain}.md                  # Structured report
├── screenshots/
│   ├── first-impression.png                  # Phase 1
│   ├── {page}-annotated.png                  # Per-page annotated
│   ├── {page}-mobile.png                     # Responsive
│   ├── {page}-tablet.png
│   ├── {page}-desktop.png
│   ├── finding-001-before.png                # Before fix
│   ├── finding-001-target.png                # Target mockup, if generated
│   ├── finding-001-after.png                 # After fix
│   └── ...
└── design-baseline.json                      # For regression mode
```

## Phase 7 - Triage

Sort all discovered findings by impact, then decide which to fix:

- High Impact: Fix first. These affect the first impression and hurt user trust.
- Medium Impact: Fix next. These reduce polish and are felt subconsciously.
- Polish: Fix if time allows. These separate good from great.

Mark findings that cannot be fixed from source code, for example third-party
widget issues or content problems requiring copy from the team, as deferred
regardless of impact.

## Phase 8 - Fix Loop

For each fixable finding, in impact order:

### 8a. Locate source

```bash
# Search for CSS classes, component names, style files
# Glob for file patterns matching the affected page
```

- Find the source file(s) responsible for the design issue.
- Only modify files directly related to the finding.
- Prefer CSS/styling changes over structural component changes.

### 8a.5. Target Mockup, If DESIGN_READY

If the gstack designer is available and the finding involves visual layout,
hierarchy, or spacing, not just a CSS value fix like wrong color or font-size,
generate a target mockup showing what the corrected version should look like:

```bash
$D generate --brief "<description of the page/component with the finding fixed, referencing DESIGN.md constraints>" --output "$REPORT_DIR/screenshots/finding-NNN-target.png"
```

Show the user: "Here's the current state (screenshot) and here's what it should
look like (mockup). Now I'll fix the source to match."

Skip this step for trivial CSS fixes. Use it when the intended design is not
obvious from the description alone.

### 8b. Fix

- Read the source code and understand the context.
- Make the minimal fix - the smallest change that resolves the design issue.
- If a target mockup was generated in 8a.5, use it as the visual reference.
- CSS-only changes are preferred because they are safer and more reversible.
- Do not refactor surrounding code, add features, or improve unrelated things.

### 8c. Commit

```bash
git add <only-changed-files>
git commit -m "style(design): FINDING-NNN - short description"
```

- One commit per fix. Never bundle multiple fixes.
- Message format: `style(design): FINDING-NNN - short description`

### 8d. Re-test

Navigate back to the affected page and verify the fix:

```bash
$B goto <affected-url>
$B screenshot "$REPORT_DIR/screenshots/finding-NNN-after.png"
$B console --errors
$B snapshot -D
```

Take a before/after screenshot pair for every fix.

### 8e. Classify

- verified: re-test confirms the fix works, no new errors introduced.
- best-effort: fix applied but could not be fully verified, for example because
  it needs a specific browser state.
- reverted: regression detected; run `git revert HEAD` and mark the finding as
  deferred.

### 8e.5. Regression Test - design-review variant

Design fixes are typically CSS-only. Only generate regression tests for fixes
involving JavaScript behavior changes: broken dropdowns, animation failures,
conditional rendering, or interactive state issues.

For CSS-only fixes, skip entirely. CSS regressions are caught by re-running
/design-review.

If the fix involved JS behavior, follow the same procedure as /qa Phase 8e.5:
study existing test patterns, write a regression test encoding the exact bug
condition, run it, and commit if it passes or defer if it fails. Commit format:
`test(design): regression test for FINDING-NNN`.

### 8f. Self-Regulation - Stop And Evaluate

Every 5 fixes, or after any revert, compute the design-fix risk level:

```
DESIGN-FIX RISK:
  Start at 0%
  Each revert:                        +15%
  Each CSS-only file change:          +0%   (safe - styling only)
  Each JSX/TSX/component file change: +5%   per file
  After fix 10:                       +1%   per additional fix
  Touching unrelated files:           +20%
```

If risk is greater than 20%, stop immediately. Show the user what you have done
so far and ask whether to continue.

Hard cap: 30 fixes. After 30 fixes, stop regardless of remaining findings.

## Phase 9 - Final Design Audit

After all fixes are applied:

1. Re-run the design audit on all affected pages.
2. If target mockups were generated during the fix loop and `DESIGN_READY`, run
   `$D verify --mockup "$REPORT_DIR/screenshots/finding-NNN-target.png" --screenshot "$REPORT_DIR/screenshots/finding-NNN-after.png"`
   to compare the fix result against the target. Include pass/fail in the report.
3. Compute final design score and AI slop score.
4. If final scores are worse than baseline, warn prominently because something
   regressed.

## Phase 10 - Report

Write the report to `$REPORT_DIR`, already set up in the setup phase.

Primary output: `$REPORT_DIR/design-audit-{domain}.md`

Also write a summary to the project index:

```bash
eval "$({{BIN_DIR}}/gstack-slug 2>/dev/null)" && mkdir -p ~/.gstack/projects/$SLUG
```

Write a one-line summary to
`~/.gstack/projects/{slug}/{user}-{branch}-design-audit-{datetime}.md` with a
pointer to the full report in `$REPORT_DIR`.

Per-finding additions beyond the standard design audit report:

- Fix Status: verified / best-effort / reverted / deferred
- Commit SHA, if fixed
- Files Changed, if fixed
- Before/After screenshots, if fixed

Summary section:

- Total findings
- Fixes applied: verified X, best-effort Y, reverted Z
- Deferred findings
- Design score delta: baseline to final
- AI slop score delta: baseline to final

PR summary:

> "Design review found N issues, fixed M. Design score X -> Y, AI slop score X -> Y."

## Phase 11 - TODOS.md Update

If the repo has a `TODOS.md`:

1. New deferred design findings: add as TODOs with impact level, category, and
   description.
2. Fixed findings that were in TODOS.md: annotate with
   "Fixed by /design-review on {branch}, {date}".

## Additional Rules - design-review specific

1. Clean working tree required. If dirty, use AskUserQuestion to offer
   commit/stash/abort before proceeding.
2. One commit per fix. Never bundle multiple design fixes into one commit.
3. Only modify tests when generating regression tests in Phase 8e.5. Never modify
   CI configuration. Never modify existing tests - only create new test files.
4. Revert on regression. If a fix makes things worse, `git revert HEAD`
   immediately.
5. Self-regulate. Follow the design-fix risk heuristic. When in doubt, stop and
   ask.
6. CSS-first. Prefer CSS/styling changes over structural component changes.
   CSS-only changes are safer and more reversible.
7. DESIGN.md export. You may write a DESIGN.md file if the user accepts the offer
   from Phase 2.
