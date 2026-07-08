# Design Outside Voices - Source Audit

Automatic for `/design-review` when Codex is available; no opt-in needed.

```bash
which codex 2>/dev/null && echo "CODEX_AVAILABLE" || echo "CODEX_NOT_AVAILABLE"
```

If `CODEX_AVAILABLE`, launch Codex and a Claude subagent in parallel.

Codex design voice:
```bash
TMPERR_DESIGN=$(mktemp /tmp/codex-design-XXXXXXXX)
_REPO_ROOT=$(git rev-parse --show-toplevel) || { echo "ERROR: not in a git repo" >&2; exit 1; }
codex exec "Review frontend source code in this repo. Evaluate: spacing systematic vs magic numbers; purposeful typography vs defaults; CSS variable color system vs scattered hex; responsive breakpoints and calc(100svh - header); a11y landmarks, alt text, contrast, 44px touch targets; 2-3 intentional motions; cards only when card is the interaction.

First classify MARKETING/LANDING PAGE vs APP UI vs HYBRID, then apply matching rules.

LITMUS CHECKS - answer YES/NO: brand/product unmistakable in first screen; one strong visual anchor; scannable by headlines; each section has one job; cards necessary; motion improves hierarchy/atmosphere; premium after decorative shadows removed.

HARD REJECTION - flag any: generic SaaS card grid first impression; beautiful image with weak brand; strong headline with no clear action; busy imagery behind text; repeated mood statements; carousel with no narrative purpose; app UI made of stacked cards instead of layout.

Be specific. Reference file:line for every finding." -C "$_REPO_ROOT" -s read-only -c 'model_reasoning_effort="high"' --enable web_search_cached < /dev/null 2>"$TMPERR_DESIGN"
```

Read stderr:
```bash
cat "$TMPERR_DESIGN" && rm -f "$TMPERR_DESIGN"
```

Claude subagent prompt:
> Review frontend source code in this repo. You are an independent senior product designer doing a source-code design audit. Focus on consistency patterns across files: spacing system, one color system vs scattered approaches, responsive breakpoint consistency, and a11y consistency. For each finding: what's wrong, severity, and file:line.

Error handling is non-blocking: auth/login/unauthorized/API key -> tell user `codex login`; timeout after 5 minutes; empty response. Continue with available voice(s), tagging `[single-model]` if needed.

Present `CODEX SAYS (design source audit):` and `CLAUDE SUBAGENT (design consistency):`.

Synthesis: use the same LITMUS SCORECARD format as `/plan-design-review`. Fill from both outputs. Merge findings into triage with `[codex]`, `[subagent]`, or `[cross-model]` tags.

Log:
```bash
{{BIN_DIR}}/gstack-review-log '{"skill":"design-outside-voices","timestamp":"'"$(date -u +%Y-%m-%dT%H:%M:%SZ)"'","status":"STATUS","source":"SOURCE","commit":"'"$(git rev-parse --short HEAD)"'"}'
```
Use STATUS `clean` or `issues_found`; SOURCE `codex+subagent`, `codex-only`, `subagent-only`, or `unavailable`.
