## Step 0: Input Detection

```bash
eval "$(~/.claude/skills/gstack/bin/gstack-slug 2>/dev/null)"
```

Detect what design context exists for this project. Run all four checks:

```bash
setopt +o nomatch 2>/dev/null || true
_CEO=$(ls -t ~/.gstack/projects/$SLUG/ceo-plans/*.md 2>/dev/null | head -1)
[ -n "$_CEO" ] && echo "CEO_PLAN: $_CEO" || echo "NO_CEO_PLAN"
```

```bash
setopt +o nomatch 2>/dev/null || true
_APPROVED=$(ls -t ~/.gstack/projects/$SLUG/designs/*/approved.json 2>/dev/null | head -1)
[ -n "$_APPROVED" ] && echo "APPROVED: $_APPROVED" || echo "NO_APPROVED"
```

```bash
setopt +o nomatch 2>/dev/null || true
_VARIANTS=$(ls -t ~/.gstack/projects/$SLUG/designs/*/variant-*.png 2>/dev/null | head -1)
[ -n "$_VARIANTS" ] && echo "VARIANTS: $_VARIANTS" || echo "NO_VARIANTS"
```

```bash
setopt +o nomatch 2>/dev/null || true
_FINALIZED=$(ls -t ~/.gstack/projects/$SLUG/designs/*/finalized.html 2>/dev/null | head -1)
[ -n "$_FINALIZED" ] && echo "FINALIZED: $_FINALIZED" || echo "NO_FINALIZED"
[ -f DESIGN.md ] && echo "DESIGN_MD: exists" || echo "NO_DESIGN_MD"
```

Route based on what was found. Check these cases in order.

### Case A: approved.json exists

If `APPROVED` was found, read it. Extract the approved variant PNG path, user
feedback, and screen name. Also read the CEO plan if one exists, because it adds
strategic context.

Read `DESIGN.md` if it exists in the repo root. These tokens take priority for
system-level values such as fonts, brand colors, and spacing scale.

Then check for prior `finalized.html`. If `FINALIZED` was also found, use
AskUserQuestion:

> Found a prior finalized HTML from a previous session. Want to evolve it
> (apply new changes on top, preserving your custom edits) or start fresh?
> A) Evolve - iterate on the existing HTML
> B) Start fresh - regenerate from the approved mockup

If evolve: read the existing HTML and apply changes on top during Step 3. If
fresh, or if no `finalized.html` exists, proceed to Step 1 with the approved PNG
as the visual reference.

### Case B: plan or variants exist, but no approved.json

If `CEO_PLAN` or `VARIANTS` was found but no `APPROVED`, read whichever context
exists:

- If CEO plan found: read it and summarize the product vision and design requirements.
- If variant PNGs found: show them inline using the Read tool.
- If DESIGN.md found: read it for design tokens and constraints.

Use AskUserQuestion:

> Found [CEO plan from /plan-ceo-review | design review variants from /plan-design-review | both]
> but no approved design mockup.
> A) Run /design-shotgun - explore design variants based on the existing plan context
> B) Skip mockups - I'll design the HTML directly from the plan context
> C) I have a PNG - let me provide the path

If A: tell the user to run `/design-shotgun`, then come back to `/design-html`.
If B: proceed to Step 1 in plan-driven mode. There is no approved PNG; the plan
is the source of truth. Ask the user for a screen name to use for the output
directory, for example `landing-page`, `dashboard`, or `pricing`. If C: accept a
PNG file path from the user and proceed with that as the reference.

### Case C: nothing found

If no context was found, use AskUserQuestion:

> No design context found for this project. How do you want to start?
> A) Run /plan-ceo-review first - think through the product strategy before designing
> B) Run /plan-design-review first - design review with visual mockups
> C) Run /design-shotgun - jump straight to visual design exploration
> D) Just describe it - tell me what you want and I'll design the HTML live

If A, B, or C: tell the user to run that skill, then come back to `/design-html`.
If D: proceed to Step 1 in freeform mode and ask the user for a screen name.

### Context summary

After routing, output a brief context summary:

- Mode: `approved-mockup`, `plan-driven`, `freeform`, or `evolve`.
- Visual reference: path to approved PNG, `none (plan-driven)`, or `none (freeform)`.
- CEO plan: path or `none`.
- Design tokens: `DESIGN.md` or `none`.
- Screen name: from `approved.json`, user-provided, or inferred from CEO plan.
