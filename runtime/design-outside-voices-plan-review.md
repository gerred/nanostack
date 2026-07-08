# Design Outside Voices - Plan Review

Opt in first:
> "Want outside design voices before the detailed review? Codex evaluates OpenAI design hard rules + litmus checks; Claude subagent does an independent completeness review."
> A) Yes - run outside design voices
> B) No - proceed without

If B, skip. If A:

```bash
which codex 2>/dev/null && echo "CODEX_AVAILABLE" || echo "CODEX_NOT_AVAILABLE"
```

If `CODEX_AVAILABLE`, launch Codex and a Claude subagent in parallel.

Codex design critique:
```bash
TMPERR_DESIGN=$(mktemp /tmp/codex-design-XXXXXXXX)
_REPO_ROOT=$(git rev-parse --show-toplevel) || { echo "ERROR: not in a git repo" >&2; exit 1; }
codex exec "Read the plan file at [plan-file-path]. Evaluate UI/UX design.

HARD REJECTION - flag any: generic SaaS card grid first impression; beautiful image with weak brand; strong headline with no clear action; busy imagery behind text; repeated mood statements; carousel with no narrative purpose; app UI made of stacked cards instead of layout.

LITMUS CHECKS - answer YES/NO: brand/product unmistakable in first screen; one strong visual anchor; scannable by headlines; each section has one job; cards necessary; motion improves hierarchy/atmosphere; premium after decorative shadows removed.

HARD RULES - classify MARKETING/LANDING PAGE vs APP UI vs HYBRID, then apply: MARKETING first viewport one composition, brand-first hierarchy, full-bleed hero, 2-3 intentional motions, composition-first layout. APP UI calm surface hierarchy, dense but readable, utility language, minimal chrome. UNIVERSAL CSS variables, no default font stacks, one job per section, cards earn existence.

For each finding: what's wrong, what happens if shipped, and specific fix. Be opinionated. No hedging." -C "$_REPO_ROOT" -s read-only -c 'model_reasoning_effort="high"' --enable web_search_cached < /dev/null 2>"$TMPERR_DESIGN"
```

Read stderr after completion:
```bash
cat "$TMPERR_DESIGN" && rm -f "$TMPERR_DESIGN"
```

Claude subagent prompt:
> Read the plan file at [plan-file-path]. You are an independent senior product designer reviewing this plan. You have NOT seen prior review. Evaluate information hierarchy, missing states, user journey, specificity of UI decisions, and design decisions that will haunt implementation. For each finding: what's wrong, severity, and fix.

Error handling is non-blocking: auth/login/unauthorized/API key -> tell user `codex login`; timeout after 5 minutes; empty response. Continue with available voice(s), tagging `[single-model]` if needed.

Present `CODEX SAYS (design critique):` and `CLAUDE SUBAGENT (design completeness):`.

DESIGN OUTSIDE VOICES - LITMUS SCORECARD:
```text
Check | Claude | Codex | Consensus
Brand unmistakable? | | |
Strong visual anchor? | | |
Scannable by headlines? | | |
One job per section? | | |
Cards necessary? | | |
Motion improves hierarchy? | | |
Premium without decorative shadows? | | |
Hard rejections triggered: |
```
CONFIRMED = both agree. DISAGREE = models differ. NOT SPEC'D = insufficient info.

Pass integration: hard rejections first in Pass 1 tagged `[HARD REJECTION]`; litmus disagreements in relevant pass with both perspectives; confirmed failures pre-loaded as known issues; passes can skip discovery and go straight to fixing.

Log:
```bash
{{BIN_DIR}}/gstack-review-log '{"skill":"design-outside-voices","timestamp":"'"$(date -u +%Y-%m-%dT%H:%M:%SZ)"'","status":"STATUS","source":"SOURCE","commit":"'"$(git rev-parse --short HEAD)"'"}'
```
Use STATUS `clean` or `issues_found`; SOURCE `codex+subagent`, `codex-only`, `subagent-only`, or `unavailable`.
