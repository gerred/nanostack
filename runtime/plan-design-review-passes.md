## The 0-10 Rating Method

For each design section, rate the plan 0-10 on that dimension. If it is not a
10, explain what would make it a 10, then do the work to get it there.

Pattern:

1. Rate: "Information Architecture: 4/10"
2. Gap: "It's a 4 because the plan doesn't define content hierarchy. A 10 would have clear primary/secondary/tertiary for every screen."
3. Fix: edit the plan to add what is missing.
4. Re-rate: "Now 8/10 - still missing mobile nav hierarchy."
5. AskUserQuestion if there is a genuine design choice to resolve.
6. Fix again; repeat until 10 or the user says "good enough, move on."

Re-run loop: invoke `/plan-design-review` again, re-rate, give sections at 8+
a quick pass, and give sections below 8 full treatment.

### "Show me what 10/10 looks like" (requires design binary)

If `DESIGN_READY` was printed during setup and a dimension rates below 7/10,
offer to generate a visual mockup showing what the improved version would look
like:

```bash
$D generate --brief "<description of what 10/10 looks like for this dimension>" --output /tmp/gstack-ideal-<dimension>.png
```

Show the mockup to the user via the Read tool. This makes the gap between what
the plan describes and what it should look like visceral, not abstract.

If the design binary is not available, skip this and continue with text-based
descriptions of what 10/10 looks like.

## Review Sections (7 passes)

Anti-skip rule: never condense, abbreviate, or skip any review pass (1-7)
regardless of plan type. Every pass in this skill exists for a reason. If a pass
has zero findings, say "No issues found" and move on, but you must evaluate it.

### Pass 1: Information Architecture
Rate 0-10: Does the plan define what the user sees first, second, third?
FIX TO 10: Add information hierarchy to the plan. Include ASCII diagram of screen/page structure and navigation flow. Apply "constraint worship" - if you can only show 3 things, which 3?
**STOP.** AskUserQuestion once per issue. Do NOT batch. Recommend + WHY. If no issues, say so and move on. Do NOT proceed until user responds.

### Pass 2: Interaction State Coverage
Rate 0-10: Does the plan specify loading, empty, error, success, partial states?
FIX TO 10: Add interaction state table to the plan:
```
  FEATURE              | LOADING | EMPTY | ERROR | SUCCESS | PARTIAL
  ---------------------|---------|-------|-------|---------|--------
  [each UI feature]    | [spec]  | [spec]| [spec]| [spec]  | [spec]
```
For each state: describe what the user SEES, not backend behavior.
Empty states are features - specify warmth, primary action, context.
**STOP.** AskUserQuestion once per issue. Do NOT batch. Recommend + WHY.

### Pass 3: User Journey & Emotional Arc
Rate 0-10: Does the plan consider the user's emotional experience?
FIX TO 10: Add user journey storyboard:
```
  STEP | USER DOES        | USER FEELS      | PLAN SPECIFIES?
  -----|------------------|-----------------|----------------
  1    | Lands on page    | [what emotion?] | [what supports it?]
  ...
```
Apply time-horizon design: 5-sec visceral, 5-min behavioral, 5-year reflective.
**STOP.** AskUserQuestion once per issue. Do NOT batch. Recommend + WHY.

### Pass 4: AI Slop Risk
Rate 0-10: Does the plan describe specific, intentional UI - or generic patterns?
FIX TO 10: Rewrite vague UI descriptions with specific alternatives.

Apply the Design Hard Rules printed in the hot Review Sections setup before this runtime rubric.
- "Cards with icons" -> what differentiates these from every SaaS template?
- "Hero section" -> what makes this hero feel like THIS product?
- "Clean, modern UI" -> meaningless. Replace with actual design decisions.
- "Dashboard with widgets" -> what makes this NOT every other dashboard?
If visual mockups were generated in Step 0.5, evaluate them against the AI slop blacklist above. Read each mockup image using the Read tool. Does the mockup fall into generic patterns (3-column grid, centered hero, stock-photo feel)? If so, flag it and offer to regenerate with more specific direction via `$D iterate --feedback "..."`.
**STOP.** AskUserQuestion once per issue. Do NOT batch. Recommend + WHY.

### Pass 5: Design System Alignment
Rate 0-10: Does the plan align with DESIGN.md?
FIX TO 10: If DESIGN.md exists, annotate with specific tokens/components. If no DESIGN.md, flag the gap and recommend `/design-consultation`.
Flag any new component - does it fit the existing vocabulary?
**STOP.** AskUserQuestion once per issue. Do NOT batch. Recommend + WHY.

### Pass 6: Responsive & Accessibility
Rate 0-10: Does the plan specify mobile/tablet, keyboard nav, screen readers?
FIX TO 10: Add responsive specs per viewport - not "stacked on mobile" but intentional layout changes. Add a11y: keyboard nav patterns, ARIA landmarks, touch target sizes (44px min), color contrast requirements.
**STOP.** AskUserQuestion once per issue. Do NOT batch. Recommend + WHY.

### Pass 7: Unresolved Design Decisions
Surface ambiguities that will haunt implementation:
```
  DECISION NEEDED              | IF DEFERRED, WHAT HAPPENS
  -----------------------------|---------------------------
  What does empty state look like? | Engineer ships "No items found."
  Mobile nav pattern?          | Desktop nav hides behind hamburger
  ...
```
If visual mockups were generated in Step 0.5, reference them as evidence when surfacing unresolved decisions. A mockup makes decisions concrete - e.g., "Your approved mockup shows a sidebar nav, but the plan doesn't specify mobile behavior. What happens to this sidebar on 375px?"
Each decision = one AskUserQuestion with recommendation + WHY + alternatives. Edit the plan with each decision as it's made.

### Post-Pass: Update Mockups (if generated)

If mockups were generated in Step 0.5 and review passes changed significant design decisions (information architecture restructure, new states, layout changes), offer to regenerate (one-shot, not a loop):

AskUserQuestion: "The review passes changed [list major design changes]. Want me to regenerate mockups to reflect the updated plan? This ensures the visual reference matches what we're actually building."

If yes, use `$D iterate` with feedback summarizing the changes, or `$D variants` with an updated brief. Save to the same `$_DESIGN_DIR` directory.

## Critical Rule - How To Ask Questions

Follow the AskUserQuestion format from the Preamble. Additional rules for plan
design reviews:

- One issue = one AskUserQuestion call. Never combine multiple issues into one question.
- Describe the design gap concretely: what is missing, and what the user will experience if it is not specified.
- Present 2-3 options. For each, state the effort to specify now and the risk if deferred.
- Map to the Design Principles above. One sentence connects your recommendation to a specific principle.
- Label with issue number plus option letter, for example `3A` or `3B`.
- Zero findings: if a section has zero findings, state "No issues, moving on" and proceed. Otherwise, use AskUserQuestion for each gap. A gap with an obvious fix is still a gap and still needs user approval before any change lands in the plan.
- Never use AskUserQuestion to ask which variant the user prefers. Always create a comparison board first (`$D compare --serve`) and open it in the browser. The board has rating controls, comments, remix/regenerate buttons, and structured feedback output. Use AskUserQuestion only to notify the user the board is open and wait for them to finish.
