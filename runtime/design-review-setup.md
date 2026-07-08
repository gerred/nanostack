# Design Review Setup Runtime

Before Phase 1, parse:
- Target URL: given URL, auto-detect, or ask; no URL on a feature branch -> diff-aware mode; no URL on `main`/`master` -> ask for a URL.
- Scope: full site unless narrowed.
- Depth: standard 5-8 pages; `--quick` = homepage + 2; `--deep` = 10-15 pages.
- Auth: none unless sign-in or cookie import is requested.

Clean tree gate:
```bash
git status --porcelain
```
If dirty, STOP and AskUserQuestion:
`Your working tree has uncommitted changes. /design-review needs a clean tree so each design fix gets its own atomic commit.`
Options: A) commit current changes, B) stash and pop after, C) abort. Recommend A.
Execute the user's choice before continuing.

Calibration:
- Read `DESIGN.md`, `design-system.md`, or equivalent if present; deviations from it are higher severity.
- If no design system exists, use universal principles and offer to create one from inferred patterns.

CDP mode: after browse setup, run `$B status 2>/dev/null | grep -q "Mode: cdp"`. If true, skip cookie import, auth-session, and headless-workaround steps because the real browser has them.

Output directory:
```bash
eval "$({{BIN_DIR}}/gstack-slug 2>/dev/null)"
REPORT_DIR="$HOME/.gstack/projects/$SLUG/designs/design-audit-$(date +%Y%m%d)"
mkdir -p "$REPORT_DIR/screenshots"
echo "REPORT_DIR: $REPORT_DIR"
```
Then return to `SKILL.md` and run browse setup, test bootstrap, and design setup before the baseline audit.
