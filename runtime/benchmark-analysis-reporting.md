# Benchmark Analysis And Reporting

Use this full workflow for `/benchmark`.

## Phase 1: Setup

```bash
eval "$({{BIN_DIR}}/gstack-slug 2>/dev/null || echo "SLUG=unknown")"
mkdir -p .gstack/benchmark-reports/baselines
```

## Phase 2: Page Discovery

Use `--pages` when provided; otherwise auto-discover from navigation like
/canary. In `--diff` mode, inspect changed files:

```bash
git diff $(gh pr view --json baseRefName -q .baseRefName 2>/dev/null || gh repo view --json defaultBranchRef -q .defaultBranchRef.name 2>/dev/null || echo main)...HEAD --name-only
```

## Phase 3: Performance Data Collection

For each page:

```bash
$B goto <page-url>
$B perf
$B eval "JSON.stringify(performance.getEntriesByType('navigation')[0])"
$B eval "JSON.stringify(performance.getEntriesByType('resource').map(r => ({name: r.name.split('/').pop().split('?')[0], type: r.initiatorType, size: r.transferSize, duration: Math.round(r.duration)})).sort((a,b) => b.duration - a.duration).slice(0,15))"
$B eval "JSON.stringify(performance.getEntriesByType('resource').filter(r => r.initiatorType === 'script').map(r => ({name: r.name.split('/').pop().split('?')[0], size: r.transferSize})))"
$B eval "JSON.stringify(performance.getEntriesByType('resource').filter(r => r.initiatorType === 'css').map(r => ({name: r.name.split('/').pop().split('?')[0], size: r.transferSize})))"
$B eval "(() => { const r = performance.getEntriesByType('resource'); return JSON.stringify({total_requests: r.length, total_transfer: r.reduce((s,e) => s + (e.transferSize||0), 0), by_type: Object.entries(r.reduce((a,e) => { a[e.initiatorType] = (a[e.initiatorType]||0) + 1; return a; }, {})).sort((a,b) => b[1]-a[1])})})()"
```

Extract TTFB (`responseStart - requestStart`), FCP, LCP, DOM Interactive,
DOM Complete, Full Load, largest resources, JS/CSS bundle bytes, total requests,
and total transfer.

## Phase 4: Baseline Capture

In `--baseline` mode, write `.gstack/benchmark-reports/baselines/baseline.json`:

```json
{"url":"<url>","timestamp":"<ISO>","branch":"<branch>","pages":{"/":{"ttfb_ms":120,"fcp_ms":450,"lcp_ms":800,"dom_interactive_ms":600,"dom_complete_ms":1200,"full_load_ms":1400,"total_requests":42,"total_transfer_bytes":1250000,"js_bundle_bytes":450000,"css_bundle_bytes":85000,"largest_resources":[{"name":"main.js","size":320000,"duration":180},{"name":"vendor.js","size":130000,"duration":90}]}}}
```

## Phase 5: Comparison

If a baseline exists, write `PERFORMANCE REPORT - [url]` with current branch vs
baseline branch. For each page include a table with `Metric`, `Baseline`,
`Current`, `Delta`, `Status`.

Compare TTFB, FCP, LCP, DOM Interactive, DOM Complete, Full Load, Total Requests,
Transfer Size, JS Bundle, and CSS Bundle.

Thresholds:
- Timing: `REGRESSION` when increase is `>50%` or `>500ms`; `WARNING` when `>20%`.
- Bundle size: `REGRESSION` when increase is `>25%`; `WARNING` when `>10%`.
- Request count: `WARNING` when increase is `>30%`.

List `REGRESSIONS DETECTED: N` with one numbered likely-cause sentence per
regression. Without baseline, report absolutes and say regression detection
requires `/benchmark <url> --baseline`.

## Phase 6: Slowest Resources

Include `TOP 10 SLOWEST RESOURCES` with resource, type, size, and duration. Mark
third-party scripts as context. Focus recommendations on first-party fixes:
code-splitting, `async`/`defer`, image dimensions/lazy loading/format, and font
loading strategy.

## Phase 7: Performance Budget

Include `PERFORMANCE BUDGET CHECK`:
- FCP `< 1.8s`
- LCP `< 2.5s`
- Total JS `< 500KB`
- Total CSS `< 100KB`
- Total Transfer `< 2MB`
- HTTP Requests `< 50`

Status is `PASS`, `WARNING (90%)` when within 90-100% of budget, or `FAIL` when
over budget. End with `Grade: X (passed/6 passing)`.

## Phase 8: Trend Analysis

For `--trend`, load historical baseline/report JSON and show the last 5 benchmarks
with date, FCP, LCP, bundle, requests, and grade. Name the direction:
improving, stable, or degrading. If degrading, cite the slope or jump, e.g.
`LCP doubled in 8 days` or `JS bundle growing 50KB/week`.

## Phase 9: Save Report

Save `.gstack/benchmark-reports/{date}-benchmark.md` and
`.gstack/benchmark-reports/{date}-benchmark.json` with page metrics,
baseline/current deltas, statuses, regression count, slowest resources, budget
statuses, grade, and trend summary when present.

## Important Rules

- Measure, do not guess: use `performance.getEntries()` data.
- Baselines are essential; without one, report absolutes and encourage baseline capture.
- Use relative thresholds against this app's baseline, not generic absolutes.
- Treat third-party scripts as context; focus recommendations on first-party fixes.
- Track bundle size as the deterministic leading indicator.
- Read-only unless explicitly asked to change code.
