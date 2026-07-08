# Office Hours Visual Sketch

Use this only when the chosen approach has user-facing UI: screens, pages, forms, dashboards, or interactive elements. If the idea is backend-only, infrastructure-only, or has no UI component, skip silently.

## Gather design context

Read `DESIGN.md` if present and use its colors, typography, spacing, and component patterns. Apply these principles: information hierarchy, interaction states, edge cases, subtraction default, and design for trust.

## Generate wireframe HTML

Create a single-page HTML sketch:
- Rough aesthetic: system fonts, thin gray borders, no color, hand-drawn-style elements.
- Self-contained: inline CSS, no external dependencies, no CDN links.
- Show the core interaction flow in 1-3 screens or states.
- Use realistic content, not Lorem ipsum.
- Add HTML comments explaining design decisions.

```bash
SKETCH_FILE="/tmp/gstack-sketch-$(date +%s).html"
```

## Render and capture

```bash
$B goto "file://$SKETCH_FILE"
$B screenshot /tmp/gstack-sketch.png
```

If `$B` is unavailable, skip rendering and tell the user: "Visual sketch requires the browse binary. Run the setup script to enable it."

Show the screenshot and ask: "Does this feel right? Want to iterate on the layout?" If they ask for changes, regenerate and re-render. If they approve or say "good enough", continue.

Reference `/tmp/gstack-sketch.png` in the design doc's "Recommended Approach" section so `/plan-design-review` and `/design-review` can see the envisioned UI.

## Outside design voices

After the wireframe is approved, optionally offer outside design perspectives:

```bash
which codex 2>/dev/null && echo "CODEX_AVAILABLE" || echo "CODEX_NOT_AVAILABLE"
```

If Codex is available, ask:

> Want outside design perspectives on the chosen approach? Codex proposes a visual thesis, content plan, and interaction ideas. A Claude subagent proposes an alternative aesthetic direction.
>
> A) Yes - get outside design voices
> B) No - proceed without

If yes, launch both voices simultaneously:

1. Codex:

```bash
TMPERR_SKETCH=$(mktemp /tmp/codex-sketch-XXXXXXXX)
_REPO_ROOT=$(git rev-parse --show-toplevel) || { echo "ERROR: not in a git repo" >&2; exit 1; }
codex exec "For this product approach, provide: a visual thesis (one sentence - mood, material, energy), a content plan (hero -> support -> detail -> CTA), and 2 interaction ideas that change page feel. Apply beautiful defaults: composition-first, brand-first, cardless, poster not document. Be opinionated." -C "$_REPO_ROOT" -s read-only -c 'model_reasoning_effort="medium"' --enable web_search_cached < /dev/null 2>"$TMPERR_SKETCH"
```

Use a 5-minute timeout. Then `cat "$TMPERR_SKETCH" && rm -f "$TMPERR_SKETCH"`.

2. Claude subagent:

`For this product approach, what design direction would you recommend? What aesthetic, typography, and interaction patterns fit? What would make this approach feel inevitable to the user? Be specific - font names, hex colors, spacing values.`

Present output under `CODEX SAYS (design sketch):` and `CLAUDE SUBAGENT (design direction):`. Failures are non-blocking.
