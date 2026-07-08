## Modes

## Test Plan Context

Before git diff heuristics, use the richest test plan source available:

1. Recent project-scoped `*-test-plan-*.md` under the repo's gstack project state.
2. Test plan output from prior `/plan-eng-review` or `/plan-ceo-review` in the conversation.
3. Git diff analysis, only if neither richer source exists.

### Diff-aware (automatic when on a feature branch with no URL)

This is the primary mode for developers verifying their work. When the user says
`/qa` without a URL and the repo is on a feature branch, automatically:

1. **Analyze the branch diff** to understand what changed:
   ```bash
   git diff main...HEAD --name-only
   git log main..HEAD --oneline
   ```

2. **Identify affected pages/routes** from the changed files:
   - Controller/route files -> which URL paths they serve
   - View/template/component files -> which pages render them
   - Model/service files -> which pages use those models; check controllers that reference them
   - CSS/style files -> which pages include those stylesheets
   - API endpoints -> test them directly with `$B js "await fetch('/api/...')"`
   - Static pages, markdown, HTML -> navigate to them directly

   If no obvious pages/routes are identified from the diff, do not skip browser
   testing. The user invoked /qa because they want browser-based verification.
   Fall back to Quick mode: navigate to the homepage, follow the top 5 navigation
   targets, check console for errors, and test any interactive elements found.
   Backend, config, and infrastructure changes affect app behavior, so always
   verify the app still works.

3. **Detect the running app** by checking common local dev ports:
   ```bash
   $B goto http://localhost:3000 2>/dev/null && echo "Found app on :3000" || \
   $B goto http://localhost:4000 2>/dev/null && echo "Found app on :4000" || \
   $B goto http://localhost:8080 2>/dev/null && echo "Found app on :8080"
   ```
   If no local app is found, check for a staging/preview URL in the PR or
   environment. If nothing works, ask the user for the URL.

4. **Test each affected page/route:**
   - Navigate to the page
   - Take a screenshot
   - Check console for errors
   - If the change was interactive, test the interaction end-to-end
   - Use `snapshot -D` before and after actions to verify the change had the expected effect

5. **Cross-reference with commit messages and PR description** to understand intent:
   what should the change do? Verify it actually does that.

6. **Check TODOS.md** if it exists for known bugs or issues related to the changed
   files. If a TODO describes a bug that this branch should fix, add it to your
   test plan. If you find a new bug during QA that is not in TODOS.md, note it in
   the report.

7. **Report findings** scoped to the branch changes:
   - Changes tested: N pages/routes affected by this branch
   - For each: does it work? Screenshot evidence.
   - Any regressions on adjacent pages?

If the user provides a URL with diff-aware mode, use that URL as the base but still
scope testing to the changed files.

### Full (default when URL is provided)

Systematic exploration. Visit every reachable page. Document 5-10 well-evidenced
issues. Produce health score. Takes 5-15 minutes depending on app size.

### Quick (`--quick`)

30-second smoke test. Visit homepage plus top 5 navigation targets. Check: page
loads, console errors, broken links. Produce health score. No detailed issue
documentation.

### Regression (`--regression <baseline>`)

Run full mode, then load `baseline.json` from a previous run. Diff which issues
are fixed, which are new, and the score delta. Append a regression section to the
report.

---

## Workflow

### Phase 1: Initialize

1. Find browse binary from Setup.
2. Create output directories.
3. Copy report template from `qa/templates/qa-report-template.md` to output dir.
4. Start timer for duration tracking.

### Phase 2: Authenticate (if needed)

If the user specified auth credentials:

```bash
$B goto <login-url>
$B snapshot -i
$B fill @e3 "user@example.com"
$B fill @e4 "[REDACTED]"
$B click @e5
$B snapshot -D
```

Never include real passwords in the report.

If the user provided a cookie file:

```bash
$B cookie-import cookies.json
$B goto <target-url>
```

If 2FA/OTP is required, ask the user for the code and wait.

If CAPTCHA blocks you, tell the user: "Please complete the CAPTCHA in the browser,
then tell me to continue."

### Phase 3: Orient

Get a map of the application:

```bash
$B goto <target-url>
$B snapshot -i -a -o "$REPORT_DIR/screenshots/initial.png"
$B links
$B console --errors
```

Detect framework and note it in report metadata:
- `__next` in HTML or `_next/data` requests -> Next.js
- `csrf-token` meta tag -> Rails
- `wp-content` in URLs -> WordPress
- Client-side routing with no page reloads -> SPA

For SPAs, the `links` command may return few results because navigation is
client-side. Use `snapshot -i` to find nav elements, buttons, and menu items.

### Phase 4: Explore

Visit pages systematically. At each page:

```bash
$B goto <page-url>
$B snapshot -i -a -o "$REPORT_DIR/screenshots/page-name.png"
$B console --errors
```

Then follow the per-page exploration checklist from `qa/references/issue-taxonomy.md`:

1. **Visual scan** - look at the annotated screenshot for layout issues.
2. **Interactive elements** - click buttons, links, controls. Do they work?
3. **Forms** - fill and submit. Test empty, invalid, and edge cases.
4. **Navigation** - check all paths in and out.
5. **States** - empty state, loading, error, overflow.
6. **Console** - any new JS errors after interactions?
7. **Responsiveness** - check mobile viewport if relevant:
   ```bash
   $B viewport 375x812
   $B screenshot "$REPORT_DIR/screenshots/page-mobile.png"
   $B viewport 1280x720
   ```

Depth judgment: spend more time on core features such as homepage, dashboard,
checkout, and search, and less on secondary pages such as about, terms, and
privacy.

Quick mode: only visit homepage plus top 5 navigation targets from Orient. Skip
the per-page checklist; just check loads, console errors, and visible broken links.

### Phase 5: Document

Document each issue immediately when found. Do not batch them.

**Interactive bugs** such as broken flows, dead buttons, and form failures:

1. Take a screenshot before the action.
2. Perform the action.
3. Take a screenshot showing the result.
4. Use `snapshot -D` to show what changed.
5. Write repro steps referencing screenshots.

```bash
$B screenshot "$REPORT_DIR/screenshots/issue-001-step-1.png"
$B click @e5
$B screenshot "$REPORT_DIR/screenshots/issue-001-result.png"
$B snapshot -D
```

**Static bugs** such as typos, layout issues, and missing images:

1. Take a single annotated screenshot showing the problem.
2. Describe what is wrong.

```bash
$B snapshot -i -a -o "$REPORT_DIR/screenshots/issue-002.png"
```

Write each issue to the report immediately using the template format from
`qa/templates/qa-report-template.md`.

### Phase 6: Wrap Up

1. Compute health score using the rubric below.
2. Write "Top 3 Things to Fix" with the 3 highest-severity issues.
3. Write console health summary aggregating all console errors seen across pages.
4. Update severity counts in the summary table.
5. Fill in report metadata: date, duration, pages visited, screenshot count, framework.
6. Save `baseline.json`:
   ```json
   {
     "date": "YYYY-MM-DD",
     "url": "<target>",
     "healthScore": N,
     "issues": [{ "id": "ISSUE-001", "title": "...", "severity": "...", "category": "..." }],
     "categoryScores": { "console": N, "links": N }
   }
   ```

Regression mode: after writing the report, load the baseline file. Compare health
score delta, issues fixed, and new issues, then append the regression section.

---

## Health Score Rubric

Compute each category score from 0-100, then take the weighted average.

### Console (weight: 15%)
- 0 errors -> 100
- 1-3 errors -> 70
- 4-10 errors -> 40
- 10+ errors -> 10

### Links (weight: 10%)
- 0 broken -> 100
- Each broken link -> -15, minimum 0

### Per-Category Scoring (Visual, Functional, UX, Content, Performance, Accessibility)

Each category starts at 100. Deduct per finding:
- Critical issue -> -25
- High issue -> -15
- Medium issue -> -8
- Low issue -> -3

Minimum 0 per category.

### Weights

| Category | Weight |
|----------|--------|
| Console | 15% |
| Links | 10% |
| Visual | 10% |
| Functional | 20% |
| UX | 15% |
| Performance | 10% |
| Content | 5% |
| Accessibility | 15% |

### Final Score

`score = sum(category_score * weight)`

---

## Framework-Specific Guidance

### Next.js
- Check console for hydration errors: `Hydration failed`, `Text content did not match`
- Monitor `_next/data` requests in network; 404s indicate broken data fetching
- Test client-side navigation by clicking links, not just `goto`
- Check for CLS (Cumulative Layout Shift) on pages with dynamic content

### Rails
- Check for N+1 query warnings in console if development mode
- Verify CSRF token presence in forms
- Test Turbo/Stimulus integration and page transitions
- Check for flash messages appearing and dismissing correctly

### WordPress
- Check for plugin conflicts: JS errors from different plugins
- Verify admin bar visibility for logged-in users
- Test REST API endpoints: `/wp-json/`
- Check for mixed content warnings

### General SPA (React, Vue, Angular)
- Use `snapshot -i` for navigation because `links` misses client-side routes
- Check for stale state by navigating away and back
- Test browser back/forward history handling
- Check for memory leaks by monitoring console after extended use

---

## Important Rules

1. **Repro is everything.** Every issue needs at least one screenshot. No exceptions.
2. **Verify before documenting.** Retry the issue once to confirm it is reproducible.
3. **Never include credentials.** Write `[REDACTED]` for passwords in repro steps.
4. **Write incrementally.** Append each issue to the report as you find it.
5. **Never read source code.** Test as a user, not a developer.
6. **Check console after every interaction.** JS errors that do not surface visually are still bugs.
7. **Test like a user.** Use realistic data. Walk through complete workflows end-to-end.
8. **Depth over breadth.** 5-10 well-documented issues with evidence beat 20 vague descriptions.
9. **Never delete output files.** Screenshots and reports accumulate intentionally.
10. **Use `snapshot -C` for tricky UIs.** It finds clickable divs the accessibility tree misses.
11. **Show screenshots to the user.** After every `$B screenshot`, `$B snapshot -a -o`,
    or `$B responsive` command, use the Read tool on the output file(s) so the
    user can see them inline. For `responsive`, Read all three files.
12. **Never refuse to use the browser.** When the user invokes /qa or /qa-only,
    they are requesting browser-based testing. Never suggest evals, unit tests, or
    other alternatives as a substitute. Even if the diff appears to have no UI
    changes, backend changes affect app behavior, so always open the browser and test.
