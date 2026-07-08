# Office Hours Visual Design Mockups

Use this only when the chosen Phase 4 approach has user-facing UI and visual exploration would help. If the design binary is unavailable, fall back to `office-hours-design-sketch`.

## Detect design binary

```bash
_ROOT=$(git rev-parse --show-toplevel 2>/dev/null)
D=""
[ -n "$_ROOT" ] && [ -x "$_ROOT/.claude/skills/gstack/design/dist/design" ] && D="$_ROOT/.claude/skills/gstack/design/dist/design"
[ -z "$D" ] && [ -x "{{SKILL_ROOT}}/design/dist/design" ] && D="{{SKILL_ROOT}}/design/dist/design"
[ -x "$D" ] && echo "DESIGN_READY" || echo "DESIGN_NOT_AVAILABLE"
```

If DESIGN_NOT_AVAILABLE, load `{{BIN_DIR}}/gstack-skill-guidance -x office-hours-design-sketch` and follow the HTML wireframe fallback.

## Generate variants

1. Set up the artifact directory:

```bash
eval "$({{BIN_DIR}}/gstack-slug 2>/dev/null)"
_DESIGN_DIR="$HOME/.gstack/projects/$SLUG/designs/mockup-$(date +%Y%m%d)"
mkdir -p "$_DESIGN_DIR"
echo "DESIGN_DIR: $_DESIGN_DIR"
```

2. Construct the brief from the approved approach. Read `DESIGN.md` if present; otherwise explore diverse directions.
3. Generate 3 variants:

```bash
$D variants --brief "<assembled brief>" --count 3 --output-dir "$_DESIGN_DIR/"
```

4. Show each PNG inline, then open the comparison board:

```bash
$D compare --images "$_DESIGN_DIR/variant-A.png,$_DESIGN_DIR/variant-B.png,$_DESIGN_DIR/variant-C.png" --output "$_DESIGN_DIR/design-board.html" --serve
```

Read stdout for the structured JSON result. No polling needed. If serve fails, ask which variant the user prefers and collect feedback manually.

## Iterate and save

If the JSON has `"regenerated": true`, read `regenerateAction` or `remixSpec`, run `$D iterate` or `$D variants`, rebuild the board with `$D compare`, then POST the new HTML to the running server:

```bash
curl -X POST http://localhost:PORT/api/reload -H 'Content-Type: application/json' -d '{"html":"$_DESIGN_DIR/design-board.html"}'
```

Parse PORT from `SERVE_STARTED: port=XXXXX`. If `"regenerated": false`, proceed with the approved variant.

Save the approved choice:

```bash
echo '{"approved_variant":"<VARIANT>","feedback":"<FEEDBACK>","date":"'$(date -u +%Y-%m-%dT%H:%M:%SZ)'","screen":"mockup","branch":"'$(git branch --show-current 2>/dev/null)'"}' > "$_DESIGN_DIR/approved.json"
```

Reference the saved mockup in the design doc or plan.
