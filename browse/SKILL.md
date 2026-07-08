---
name: browse
preamble-tier: 1
version: 1.1.0
description: |
  Fast headless browser for QA testing and site dogfooding. Navigate any URL, interact with
  elements, verify page state, diff before/after actions, take annotated screenshots, check
  responsive layouts, test forms and uploads, handle dialogs, and assert element states.
  ~100ms per command. Use when you need to test a feature, verify a deployment, dogfood a
  user flow, or file a bug with evidence. Use when asked to "open in browser", "test the
  site", "take a screenshot", or "dogfood this". (gstack)
triggers:
  - browse a page
  - headless browser
  - take page screenshot
allowed-tools:
  - Bash
  - Read
  - AskUserQuestion

---
<!-- GENERATED from SKILL.md.tmpl; edit template; regenerate with bun run gen:skill-docs -->
## Preamble (run first)
Run: `source <(~/.claude/skills/gstack/bin/gstack-skill-start -s browse -t 1 2>/dev/null || .claude/skills/gstack/bin/gstack-skill-start -s browse -t 1 2>/dev/null || true)`

## Skill Invocation During Plan Mode
Follow the preamble command's `PLAN_MODE` output. Fallback: safe ops `$B`/`$D`/codex/`~/.gstack/`/plan files/artifact `open`; invoked skill starts Step 0; AskUserQuestion ends turn (else `## Decisions to confirm` or `BLOCKED — AskUserQuestion unavailable`); STOP stops; ExitPlanMode only fallback/completion/cancel; run `PLAN MODE EXCEPTION — ALWAYS RUN`.

## Runtime Guidance
Run and follow output (stop on `*_ERROR`; obey `ARTIFACTS_SYNC_ACTION:`; continue otherwise): `~/.claude/skills/gstack/bin/gstack-skill-guidance -s browse -t 1 2>/dev/null || true`
Fallback closeout if helper unavailable: **DONE**/**DONE_WITH_CONCERNS**/**BLOCKED**/**NEEDS_CONTEXT** plus evidence; after repeated/security/unverified failure include `STATUS`/`REASON`/`ATTEMPTED`/`RECOMMENDATION`; telemetry last: `~/.claude/skills/gstack/bin/gstack-skill-complete -s "browse" -o "OUTCOME" -b "USED_BROWSE" 2>/dev/null || true`; before ExitPlanMode ensure `## GSTACK REVIEW REPORT` (try `~/.claude/skills/gstack/bin/gstack-skill-guidance -x plan-file-review-report`, else append "NO REVIEWS YET" rows). Voice fallback if Runtime Guidance unavailable: direct, concrete, user-outcome-led; cite files/commands/next action; avoid filler, corporate/academic tone, em dashes, and AI vocabulary.

# browse: QA Testing & Dogfooding

Persistent headless Chromium. First call auto-starts (~3s), then ~100ms per
command. State persists: cookies, tabs, login sessions.

## SETUP (run before browse commands)
`$B` will be the browser CLI command. This discovers the compiled browser binary and prints `READY: <path>` (exports `B=<path>`) or `NEEDS_SETUP`; stop on NEEDS_SETUP.
```bash
_ROOT=$(git rev-parse --show-toplevel 2>/dev/null || true)
source <(~/.claude/skills/gstack/bin/gstack-skill-browse-setup -s 2>/dev/null || { [ -n "$_ROOT" ] && [ -x "$_ROOT/bin/gstack-skill-browse-setup" ] && "$_ROOT/bin/gstack-skill-browse-setup" -s 2>/dev/null; } || printf '%s\n' 'echo NEEDS_SETUP' 'export _GSTACK_BROWSE_STATUS=NEEDS_SETUP' 'unset B')
```
If `NEEDS_SETUP`: ask "gstack browse needs a one-time build (~10 seconds). OK to proceed?" then STOP. With approval run `cd "$_GSTACK_SKILL_DIR" && ./setup`; if setup lacks `bun`, run `~/.claude/skills/gstack/bin/gstack-skill-browse-setup -g`, follow output, rerun.
After READY, `$B` is the compiled browser CLI; run commands as `$B goto <url>`, `$B snapshot -i`, and `$B screenshot /tmp/page.png`. Do not run browse commands after NEEDS_SETUP until setup succeeds.

## Core QA Patterns

```bash
# Page/prod check
$B goto https://yourapp.com
$B text
$B console
$B network
$B is visible ".main-content"

# User flow: refs -> act -> diff/assert
$B goto https://app.com/login
$B snapshot -i
$B fill @e3 "user@test.com"
$B fill @e4 "password"
$B click @e5
$B snapshot -D
$B is visible ".dashboard"

# Evidence and broad click scan
$B snapshot -i -a -o /tmp/annotated.png   # labeled screenshot
$B screenshot /tmp/bug.png                # plain screenshot
$B console                                # error log
$B snapshot -C                   # finds divs with cursor:pointer, onclick, tabindex
$B click @c1

# Assertions
$B is visible ".modal"
$B is enabled "#submit-btn"
$B is disabled "#submit-btn"
$B is checked "#agree-checkbox"
$B is editable "#name-field"
$B is focused "#search-input"
$B js "document.body.textContent.includes('Success')"

# Responsive, uploads, dialogs, compare
$B responsive /tmp/layout        # mobile + tablet + desktop screenshots
$B viewport 375x812
$B screenshot /tmp/mobile.png
$B upload "#file-input" /path/to/file.pdf
$B is visible ".upload-success"
$B dialog-accept "yes"
$B click "#delete-button"
$B dialog
$B snapshot -D
$B diff https://staging.app.com https://prod.app.com
```

After `$B screenshot`, `$B snapshot -a -o`, or `$B responsive`, always use the Read tool on the output PNG(s) so the user can see them. Without this, screenshots are invisible.

## Extended Workflows

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x browse-workflows 2>/dev/null || echo "BROWSE_WORKFLOWS_ERROR"`

## User Handoff

For CAPTCHA, bot detection, MFA/OAuth, or complex interactions after 3 failed
attempts, hand off to the user:

```bash
$B handoff "Stuck on CAPTCHA at login page"
# AskUserQuestion: "I've opened Chrome at the login page. Please solve it and tell me when done."
$B resume
```

State persists across handoff. After `resume`, re-snapshot wherever the user left off.

## Headed Mode + Proxy + Anti-Bot Sites

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x browse-headed-proxy 2>/dev/null || echo "BROWSE_HEADED_PROXY_ERROR"`

## Snapshot Flags

The snapshot is your primary tool for understanding and interacting with pages.
`$B` is the browse binary (resolved from `$_ROOT/.claude/skills/gstack/browse/dist/browse` or `~/.claude/skills/gstack/browse/dist/browse`).

**Syntax:** `$B snapshot [flags]`

```
-i        --interactive           Interactive elements only (buttons, links, inputs) with @e refs. Also auto-enables cursor-interactive scan (-C) to capture dropdowns and popovers.
-c        --compact               Compact (no empty structural nodes)
-d <N>    --depth                 Limit tree depth (0 = root only, default: unlimited)
-s <sel>  --selector              Scope to CSS selector
-D        --diff                  Unified diff against previous snapshot (first call stores baseline)
-a        --annotate              Annotated screenshot with red overlay boxes and ref labels
-o <path> --output                Output path for annotated screenshot (default: <temp>/browse-annotated.png)
-C        --cursor-interactive    Cursor-interactive elements (@c refs — divs with pointer, onclick). Auto-enabled when -i is used.
-H <json> --heatmap               Color-coded overlay screenshot from JSON map: '{"@e1":"green","@e3":"red"}'. Valid colors: green, yellow, red, blue, orange, gray.
```

All flags can be combined. `-o` only applies with `-a`; `-D` stores/compares a baseline; refs invalidate on navigation.
Use @refs as selectors after snapshot:
```bash
$B click @e3       $B fill @e4 "value"     $B hover @e1
$B html @e2        $B css @e5 "color"      $B attrs @e6
$B click @c1       # cursor-interactive ref (from -C)
```
Example: `$B snapshot -i -a -C -o /tmp/annotated.png`.

## Full Command List

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x browse-command-reference 2>/dev/null || echo "BROWSE_COMMAND_REFERENCE_ERROR"`
