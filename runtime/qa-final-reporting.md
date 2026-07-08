## QA Final Reporting

Use this after the Phase 8 fix loop.

### Phase 9: Final QA

After all fixes are applied:

1. Re-run QA on all affected pages.
2. Compute the final health score.
3. If the final score is worse than baseline, warn prominently because something
   regressed.

### Phase 10: Report

Write the report to both local and project-scoped locations.

Local:

```text
.gstack/qa-reports/qa-report-{domain}-{YYYY-MM-DD}.md
```

Project-scoped: write a test outcome artifact for cross-session context:

```bash
eval "$({{BIN_DIR}}/gstack-slug 2>/dev/null)" && mkdir -p ~/.gstack/projects/$SLUG
```

Then write:

```text
~/.gstack/projects/{slug}/{user}-{branch}-test-outcome-{datetime}.md
```

Per-issue additions beyond the standard report template:

- Fix Status: verified / best-effort / reverted / deferred
- Commit SHA, if fixed
- Files Changed, if fixed
- Before/after screenshots, if fixed

Summary section:

- Total issues found
- Fixes applied: verified X, best-effort Y, reverted Z
- Deferred issues
- Health score delta: baseline -> final

PR Summary: include a one-line summary suitable for PR descriptions:

> QA found N issues, fixed M, health score X -> Y.

### Phase 11: TODOS.md Update

If the repo has a `TODOS.md`:

1. New deferred bugs -> add TODOs with severity, category, and repro steps.
2. Fixed bugs that were in `TODOS.md` -> annotate with
   `Fixed by /qa on {branch}, {date}`.
