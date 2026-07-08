# Canary Monitoring And Reporting

Arguments:
- `/canary <url>`: monitor for 10 minutes after deploy.
- `--duration 5m`: custom duration, 1m to 30m.
- `--baseline`: capture baseline before deploy, then stop.
- `--pages /,/dashboard`: explicit pages.
- `--quick`: one health pass, no loop.

Important rules: start within 30 seconds, alert on baseline deltas rather than absolutes, include screenshot paths, require `2+` consecutive checks before alerting, treat no-baseline mode as health check, use relative performance thresholds (`2x` baseline regression, `1.5x` possible variance), and stay read-only unless asked to investigate/fix.

## Phase 1: Setup

```bash
eval "$({{BIN_DIR}}/gstack-slug 2>/dev/null || echo "SLUG=unknown")"
mkdir -p .gstack/canary-reports/baselines .gstack/canary-reports/screenshots
```

Parse args. Default duration: 10 minutes. Default pages: auto-discover from navigation.

## Phase 2: Baseline Capture

If `--baseline` is passed, capture before deploy, save `.gstack/canary-reports/baseline.json`, then STOP: `Baseline captured. Deploy your changes, then run /canary <url> to monitor.`

For each page:

```bash
$B goto <page-url>
$B snapshot -i -a -o ".gstack/canary-reports/baselines/<page-name>.png"
$B console --errors
$B perf
$B text
```

Manifest schema:

```json
{"url":"<url>","timestamp":"<ISO>","branch":"<current branch>","pages":{"/":{"screenshot":"baselines/home.png","console_errors":0,"load_time_ms":450}}}
```

## Phase 3: Page Discovery

If `--pages` is absent:

```bash
$B goto <url>
$B links
$B snapshot -i
```

Extract top 5 internal nav links, always include homepage, then AskUserQuestion: monitor discovered pages, add more pages, or homepage only. Recommend discovered pages.

## Phase 4: Pre-Deploy Snapshot

If no baseline exists, take a reference snapshot for each monitored page:

```bash
$B goto <page-url>
$B snapshot -i -a -o ".gstack/canary-reports/screenshots/pre-<page-name>.png"
$B console --errors
$B perf
```

Record console error count and load time for regression comparison.

## Phase 5: Continuous Monitoring Loop

Monitor for the requested duration. Every 60 seconds, check each page:

```bash
$B goto <page-url>
$B snapshot -i -a -o ".gstack/canary-reports/screenshots/<page-name>-<check-number>.png"
$B console --errors
$B perf
```

Compare each check against the baseline or pre-deploy snapshot:
- Page load failure or timeout: `CRITICAL`
- New console errors: `HIGH`
- Load time greater than `2x` baseline: `MEDIUM`
- New 404/broken links: `LOW`

Alert on changes, not absolutes. Baseline errors are acceptable if unchanged. Only alert after the same issue persists for `2+` consecutive checks; treat one-off network blips as transient.

For `CRITICAL` or `HIGH`, immediately AskUserQuestion with `CANARY ALERT`, time/check number, page, severity, finding, screenshot path, baseline value, and current value. Options: `Investigate now`, `Continue monitoring`, `Rollback`, `Dismiss`. Recommend rollback/investigation for critical, continue for plausible transient issues.

## Phase 6: Health Report

After monitoring completes or stops early, write `CANARY REPORT - [url]` with duration, pages monitored, checks performed, and status `HEALTHY`, `DEGRADED`, or `BROKEN`.

Include per-page results table: page, status, error delta, average load, and baseline comparison. Include alert counts by severity, screenshot directory, and verdict: `DEPLOY IS HEALTHY` or `DEPLOY HAS ISSUES`.

Always include `Alert policy: only alert after 2+ consecutive checks; one-off blips are transient unless critical evidence repeats. Alert options are Investigate now, Continue monitoring, Rollback, Dismiss.`

Save `.gstack/canary-reports/{date}-canary.md` and `.gstack/canary-reports/{date}-canary.json`.

Log review-dashboard JSONL after:

```bash
eval "$({{BIN_DIR}}/gstack-slug 2>/dev/null || echo "SLUG=unknown")"
mkdir -p ~/.gstack/projects/$SLUG
```

```json
{"skill":"canary","timestamp":"<ISO>","status":"<HEALTHY/DEGRADED/BROKEN>","url":"<url>","duration_min":<N>,"alerts":<N>}
```

## Phase 7: Baseline Update

If the deploy is healthy, AskUserQuestion:
- A) Update baseline with current screenshots
- B) Keep old baseline

Recommend A. If chosen, copy the latest screenshots to `.gstack/canary-reports/baselines/` and update `baseline.json`.
