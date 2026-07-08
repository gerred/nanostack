## Design Consultation AI Mockups

Use this Path A when the gstack designer is available (`DESIGN_READY`). Generate
AI-rendered mockups showing the proposed design system applied to realistic
screens for this product. This is stronger than a token-only preview because the
user sees what their product could actually feel like.

### Output Directory

```bash
eval "$({{BIN_DIR}}/gstack-slug 2>/dev/null)"
_DESIGN_DIR="$HOME/.gstack/projects/$SLUG/designs/design-system-$(date +%Y%m%d)"
mkdir -p "$_DESIGN_DIR"
echo "DESIGN_DIR: $_DESIGN_DIR"
```

### Construct The Brief

Build the brief from the Phase 3 proposal and Phase 1 product context:

```bash
$D variants --brief "<product name: [name]. Product type: [type]. Aesthetic: [direction]. Colors: primary [hex], secondary [hex], neutrals [range]. Typography: display [font], body [font]. Layout: [approach]. Show a realistic [page type] screen with [specific content for this product].>" --count 3 --output-dir "$_DESIGN_DIR/"
```

The screen must be realistic for the product type. Use real domain content, not
generic placeholders.

### Quality Gate

Run a quality check on each variant:

```bash
$D check --image "$_DESIGN_DIR/variant-A.png" --brief "<the original brief>"
```

Before presenting variants, self-gate each one:

> Would a human designer be embarrassed to put their name on this?

Discard and regenerate any variant that trips this gate. Hard rejection triggers:
purple gradient hero, 3-column SaaS grid, centered-everything, Inter body text,
generic stock-photo feel, system-ui font, gradient CTA button, or uniform bubble
radius everywhere.

Show each accepted variant inline for instant preview. Tell the user:

> I've generated 3 visual directions applying your design system to a realistic
> [product type] screen. Pick your favorite in the comparison board that just
> opened in your browser. You can also remix elements across variants.

### After Selection

Do not run this subsection until the comparison board feedback loop has produced
an approved variant. After the user picks a direction:

```bash
$D extract --image "$_DESIGN_DIR/variant-<CHOSEN>.png"
```

Use extracted tokens for DESIGN.md so colors, typography, and spacing are grounded
in what the user approved visually, not only in text.

If the user wants to iterate:

```bash
$D iterate --feedback "<user's feedback>" --output "$_DESIGN_DIR/refined.png"
```

### Plan Mode Vs Implementation Mode

- **Plan mode:** Add the approved mockup path and extracted tokens to the plan
  file under `## Approved Design Direction`. DESIGN.md is written later during
  implementation.
- **Implementation mode:** Proceed to Phase 6 and write DESIGN.md using the
  extracted tokens plus Phase 3 rationale.
