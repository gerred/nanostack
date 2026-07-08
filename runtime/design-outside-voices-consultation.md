# Design Outside Voices - Consultation

Opt in first:
> "Want outside design voices? Codex evaluates OpenAI design hard rules + litmus checks; Claude subagent does an independent design direction proposal."
> A) Yes - run outside design voices
> B) No - proceed without

If B, skip. If A:

```bash
which codex 2>/dev/null && echo "CODEX_AVAILABLE" || echo "CODEX_NOT_AVAILABLE"
```

If `CODEX_AVAILABLE`, launch Codex and a Claude subagent in parallel.

Codex design direction:
```bash
TMPERR_DESIGN=$(mktemp /tmp/codex-design-XXXXXXXX)
_REPO_ROOT=$(git rev-parse --show-toplevel) || { echo "ERROR: not in a git repo" >&2; exit 1; }
codex exec "Given this product context, propose a complete design direction: visual thesis describing mood/material/energy; specific typography names (not defaults; no Inter/Roboto/Arial/system) plus hex colors; CSS variables for background/surface/text/accent; composition-first layout with first viewport as poster; 2 deliberate departures from category norms; anti-slop: no purple gradients, 3-column icon grids, centered everything, or decorative blobs. Be opinionated and specific. Do not hedge. Own the direction." -C "$_REPO_ROOT" -s read-only -c 'model_reasoning_effort="medium"' --enable web_search_cached < /dev/null 2>"$TMPERR_DESIGN"
```

Read stderr:
```bash
cat "$TMPERR_DESIGN" && rm -f "$TMPERR_DESIGN"
```

Claude subagent prompt:
> Given this product context, propose a design direction that would SURPRISE. What would the cool indie studio do that the enterprise UI team would not? Include aesthetic direction, specific typography stack, color palette with hex values, 2 deliberate departures from category norms, and the emotional reaction the user should have in the first 3 seconds. Be bold, specific, no hedging.

Error handling is non-blocking: auth/login/unauthorized/API key -> tell user `codex login`; timeout after 5 minutes; empty response. Continue with available voice(s), tagging `[single-model]` if needed.

Present `CODEX SAYS (design direction):` and `CLAUDE SUBAGENT (design direction):`.

Synthesis: in the Phase 3 proposal, reference Claude main + Codex + subagent. Present areas of agreement, genuine divergences as creative alternatives, and rationale such as: "Codex and I agree on X. Codex suggested Y where I'm proposing Z - here's why..."

Log:
```bash
{{BIN_DIR}}/gstack-review-log '{"skill":"design-outside-voices","timestamp":"'"$(date -u +%Y-%m-%dT%H:%M:%SZ)"'","status":"STATUS","source":"SOURCE","commit":"'"$(git rev-parse --short HEAD)"'"}'
```
Use STATUS `clean` or `issues_found`; SOURCE `codex+subagent`, `codex-only`, `subagent-only`, or `unavailable`.
