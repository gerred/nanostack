# Design Shotgun Intake, Context, And Taste Memory

Use before variant generation. This workflow decides whether to resume a prior
exploration, gathers enough brief context, and loads taste memory.

## Step 0: Session Detection

Check for prior approved design sessions:

```bash
eval "$({{BIN_DIR}}/gstack-slug 2>/dev/null)"
setopt +o nomatch 2>/dev/null || true
_PREV=$(find ~/.gstack/projects/$SLUG/designs/ -name "approved.json" -maxdepth 2 2>/dev/null | sort -r | head -5)
[ -n "$_PREV" ] && echo "PREVIOUS_SESSIONS_FOUND" || echo "NO_PREVIOUS_SESSIONS"
echo "$_PREV"
```

If previous sessions exist, read each `approved.json`, summarize date, screen,
chosen variant, and feedback, then AskUserQuestion:
- A) Revisit - reopen the comparison board from existing PNGs and resume feedback.
- B) New exploration - start fresh with new or updated instructions.
- C) Something else.

If no sessions exist, say this first-time message: `/design-shotgun` generates
multiple AI design directions, opens them side by side, and lets the user pick a
favorite. It can be run any time during development.

## Step 1: Context Gathering

If invoked by another skill and `$_DESIGN_BRIEF` is set, skip to Step 2.

Standalone runs need five dimensions:
1. Who the design is for.
2. Job to be done on this screen/page.
3. What exists in the codebase.
4. User flow into and out of the screen.
5. Edge cases: long names, zero results, errors, mobile, first-time vs power user.

Auto-gather first:

```bash
cat DESIGN.md 2>/dev/null | head -80 || echo "NO_DESIGN_MD"
ls src/ app/ pages/ components/ 2>/dev/null | head -30
setopt +o nomatch 2>/dev/null || true
ls ~/.gstack/projects/$SLUG/*office-hours* 2>/dev/null | head -5
```

If DESIGN.md exists, tell the user you will follow it by default unless they ask
to diverge.

Check for a live local site:

```bash
curl -s -o /dev/null -w "%{http_code}" http://localhost:3000 2>/dev/null || echo "NO_LOCAL_SITE"
```

If a local site is running and the user referenced a URL or said they dislike the
current look, capture a screenshot and use `$D evolve` instead of `$D variants`.

Ask one AskUserQuestion with pre-filled inferred context, remaining gaps, and
variant count. Default to 3 variants; allow up to 8 for important screens. Limit
context gathering to two rounds, then proceed with stated assumptions.

## Step 2: Taste Memory

Load the persistent taste-profile workflow:

```bash
{{BIN_DIR}}/gstack-skill-guidance -x design-consultation-taste-profile 2>/dev/null || echo "DESIGN_CONSULTATION_TASTE_PROFILE_ERROR"
```

Follow the printed taste-profile rules exactly. If the command prints
`DESIGN_CONSULTATION_TASTE_PROFILE_ERROR`, stop and report incomplete runtime
guidance.

Also read recent legacy `approved.json` files:

```bash
setopt +o nomatch 2>/dev/null || true
_TASTE=$(find ~/.gstack/projects/$SLUG/designs/ -name "approved.json" -maxdepth 2 2>/dev/null | sort -r | head -10)
```

Extract patterns from approved variants, merge them with taste-profile signals,
limit to the last 10 sessions, and skip corrupted JSON.

When the user picks a variant, call:
`{{BIN_DIR}}/gstack-taste-update approved <variant-path>`.
When they explicitly reject a variant, call:
`{{BIN_DIR}}/gstack-taste-update rejected <variant-path>`.

## Rules

- All artifacts go under `~/.gstack/projects/$SLUG/designs/`.
- Show variants inline before opening the board.
- Confirm feedback before saving.
- Taste memory is automatic unless the user asks to ignore it.
- Two context-gathering rounds maximum.
- DESIGN.md is the default design constraint unless the user says otherwise.
