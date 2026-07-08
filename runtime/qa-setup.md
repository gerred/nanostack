# QA Setup Reference

Use this before baseline testing.

## Request Parameters

Parse the user's request for:

| Parameter | Default | Override example |
|-----------|---------|------------------|
| Target URL | auto-detect or ask | `https://myapp.com`, `http://localhost:3000` |
| Tier | Standard | `--quick`, `--exhaustive` |
| Mode | full | `--regression .gstack/qa-reports/baseline.json` |
| Output dir | `.gstack/qa-reports/` | `Output to /tmp/qa` |
| Scope | full app or diff-scoped | `Focus on the billing page` |
| Auth | none | `Sign in to user@example.com`, `Import cookies from cookies.json` |

If no URL is given and the repo is on a feature branch, automatically enter
diff-aware mode from `qa-methodology`. This is the common branch-verification
path.

## Tier Semantics

For `/qa`, tiers determine which issues get fixed:

- Quick: fix critical + high only
- Standard: fix critical + high + medium
- Exhaustive: fix all, including low/cosmetic

For `/qa-only`, tiers scope testing/reporting depth only. Never fix anything.

## Browser Session

After `BROWSE_SETUP` has set `$B`, check whether browse is connected to the
user's real browser:

```bash
$B status 2>/dev/null | grep -q "Mode: cdp" && echo "CDP_MODE=true" || echo "CDP_MODE=false"
```

If `CDP_MODE=true`, skip cookie import prompts, user-agent overrides, and
headless detection workarounds. The user's real auth sessions are already
available.

Create the report directory before capturing evidence:

```bash
REPORT_DIR="${REPORT_DIR:-.gstack/qa-reports}"
mkdir -p "$REPORT_DIR/screenshots"
```
