# QA-Only Reporting

Write:
- local `.gstack/qa-reports/qa-report-{domain}-{YYYY-MM-DD}.md`
- project `~/.gstack/projects/{slug}/{user}-{branch}-test-outcome-{datetime}.md`

Optional project dir:

```bash
eval "$({{BIN_DIR}}/gstack-slug 2>/dev/null)" && mkdir -p ~/.gstack/projects/$SLUG
```

Report dir contains screenshots (`initial.png`, `issue-001-step-1.png`, `issue-001-result.png`) and `baseline.json`.

Report sections:

1. Summary: target, mode, scope, auth state, pages tested, duration, screenshot count.
2. Health score: final score, category scores, and top 3 issues.
3. Issues: one entry per bug with severity, category, page, evidence screenshots,
   repro steps, expected behavior, and actual behavior.
4. Console health: aggregate console errors and the pages where they appeared.
5. Regression comparison when `--regression <baseline>` was provided.

Do not include source guesses, patch plans, or fix recommendations. If no test
framework is detected, only include the `/qa` bootstrap note from the main skill.

When adapting the shared QA report template for `/qa-only`, omit fix-specific
sections: Fixes Applied, Before/After Evidence, Regression Tests, Ship Readiness,
and PR Summary. Do not mark them as deferred; they do not apply.
