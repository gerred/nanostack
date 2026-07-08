## CEO Review Context Scan

Run this scan after the office-hours fallback check and before Step 0.

### TODOS.md

When reading `TODOS.md`:

- Note TODOs this plan touches, blocks, or unlocks.
- Check whether deferred work from prior reviews relates to this plan.
- Flag dependencies: does this plan enable or depend on deferred items?
- Map known pain points from TODOs to the plan's scope.

### Current System Map

Map:

- Current system state.
- Work already in flight: open PRs, branches, stashed changes.
- Known pain points most relevant to this plan.
- FIXME/TODO comments in files this plan touches.

### Retrospective Check

Check this branch's git log. If prior commits suggest a previous review cycle
(review-driven refactors, reverted changes, repeated churn), note what changed
and whether the current plan re-touches those areas. Be more aggressive in
recurring problem areas; they are architectural smells.

### Frontend/UI Scope Detection

If the plan involves any new UI screens/pages, existing UI component changes,
user-facing interactions, frontend framework changes, user-visible state,
mobile/responsive behavior, or design-system changes, note `DESIGN_SCOPE` for
Section 11.

### Taste Calibration

In EXPANSION and SELECTIVE EXPANSION modes, identify 2-3 files or patterns in
the existing codebase that are particularly well-designed and 1-2 patterns that
are frustrating. Use these as style references and anti-patterns.

Report context-scan findings before proceeding to Step 0.

### Landscape Check

Read `ETHOS.md` for Search Before Building. Before challenging scope, understand
the landscape. WebSearch for:

- `[product category] landscape {current year}`
- `[key feature] alternatives`
- `why [incumbent/conventional approach] [succeeds/fails]`

If WebSearch is unavailable, skip this check and note:
"Search unavailable - proceeding with in-distribution knowledge only."

Run the three-layer synthesis:

- **[Layer 1]** Tried-and-true approach in this space.
- **[Layer 2]** What search results say.
- **[Layer 3]** First-principles reasoning, especially where conventional
  wisdom may be wrong.

Feed this into Premise Challenge (0A) and Dream State Mapping (0C). If a eureka
moment appears, surface it during the expansion opt-in ceremony as a
differentiation opportunity and log it through the preamble's eureka guidance.
