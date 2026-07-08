# Design Setup

Run before any design mockup command:

```bash
_ROOT=$(git rev-parse --show-toplevel 2>/dev/null || true)
D=""; B=""; _roots=()
if [ -n "$_ROOT" ]; then
  for _r in "$_ROOT"/.{agents,claude,factory,kiro,opencode,slate,cursor,openclaw,hermes,gbrain}/skills/gstack; do [ -d "$_r" ] && _roots+=("$_r"); done
fi
_roots+=("{{SKILL_ROOT}}")
for _r in "${_roots[@]}"; do
  [ -z "$D" ] && [ -x "$_r/design/dist/design" ] && D="$_r/design/dist/design"
  [ -z "$B" ] && [ -x "$_r/browse/dist/browse" ] && B="$_r/browse/dist/browse"
done
[ -z "$D" ] && [ -n "${GSTACK_DESIGN:-}" ] && [ -x "${GSTACK_DESIGN%/}/design" ] && D="${GSTACK_DESIGN%/}/design"
[ -z "$B" ] && [ -n "${GSTACK_BROWSE:-}" ] && [ -x "${GSTACK_BROWSE%/}/browse" ] && B="${GSTACK_BROWSE%/}/browse"
[ -n "$D" ] && echo "DESIGN_READY: $D" || echo "DESIGN_NOT_AVAILABLE"
[ -n "$B" ] && echo "BROWSE_READY: $B" || echo "BROWSE_NOT_AVAILABLE (will use 'open' to view comparison boards)"
```

If `DESIGN_NOT_AVAILABLE`: use the HTML wireframe/sketch fallback. If `BROWSE_NOT_AVAILABLE`: open boards with `open file://...`.

If `DESIGN_READY`: `$D generate`, `$D variants`, `$D compare`, `$D serve`, `$D check`, `$D iterate`, and `$D evolve` are available.

Artifacts: mockups, boards, and `approved.json` go under `~/.gstack/projects/$SLUG/designs/`; never `.context/`, `docs/designs/`, `/tmp/`, or project dirs except temporary `/tmp` then copy into state. Design artifacts are user data and persist across branches, conversations, and workspaces.
