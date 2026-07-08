## Required Outputs

### "NOT in scope" section

Design decisions considered and explicitly deferred, with one-line rationale each.

### "What already exists" section

Existing `DESIGN.md`, UI patterns, and components that the plan should reuse.

### TODOS.md updates

After all review passes are complete, present each potential TODO as its own
individual AskUserQuestion. Never batch TODOs. Never silently skip this step.

For design debt such as missing accessibility, unresolved responsive behavior,
or deferred empty states, each TODO gets:

- What: one-line description of the work.
- Why: the concrete problem it solves or value it unlocks.
- Pros: what you gain by doing this work.
- Cons: cost, complexity, or risks of doing it.
- Context: enough detail that someone picking this up in 3 months understands the motivation.
- Depends on / blocked by: any prerequisites.

Then present options:

- A) Add to `TODOS.md`
- B) Skip - not valuable enough
- C) Build it now in this PR instead of deferring

### Completion Summary

```text
  +====================================================================+
  |         DESIGN PLAN REVIEW - COMPLETION SUMMARY                    |
  +====================================================================+
  | System Audit         | [DESIGN.md status, UI scope]                |
  | Step 0               | [initial rating, focus areas]               |
  | Pass 1  (Info Arch)  | ___/10 -> ___/10 after fixes                |
  | Pass 2  (States)     | ___/10 -> ___/10 after fixes                |
  | Pass 3  (Journey)    | ___/10 -> ___/10 after fixes                |
  | Pass 4  (AI Slop)    | ___/10 -> ___/10 after fixes                |
  | Pass 5  (Design Sys) | ___/10 -> ___/10 after fixes                |
  | Pass 6  (Responsive) | ___/10 -> ___/10 after fixes                |
  | Pass 7  (Decisions)  | ___ resolved, ___ deferred                  |
  +--------------------------------------------------------------------+
  | NOT in scope         | written (___ items)                         |
  | What already exists  | written                                     |
  | TODOS.md updates     | ___ items proposed                          |
  | Approved Mockups     | ___ generated, ___ approved                  |
  | Decisions made       | ___ added to plan                           |
  | Decisions deferred   | ___ (listed below)                          |
  | Overall design score | ___/10 -> ___/10                            |
  +====================================================================+
```

If all passes are 8 or higher: "Plan is design-complete. Run /design-review
after implementation for visual QA."

If any pass is below 8, note what is unresolved and why the user chose to defer
it.

### Unresolved Decisions

If any AskUserQuestion goes unanswered, note it here. Never silently default to
an option.

### Approved Mockups

If visual mockups were generated during this review, add this to the plan file:

```markdown
## Approved Mockups

| Screen/Section | Mockup Path | Direction | Notes |
|----------------|-------------|-----------|-------|
| [screen name]  | ~/.gstack/projects/$SLUG/designs/[folder]/[filename].png | [brief description] | [constraints from review] |
```

Include the full path to each approved mockup, a one-line description of the
direction, and any constraints. The implementer reads this to know exactly which
visual to build from. These persist across conversations and workspaces. If no
mockups were generated, omit this section.

## Review Log

After producing the Completion Summary, persist the review result.

PLAN MODE EXCEPTION - ALWAYS RUN: this command writes review metadata to
`~/.gstack/`, the same user config pattern the preamble already uses. The review
dashboard depends on this data. Skipping it breaks the review readiness
dashboard in /ship.

```bash
{{BIN_DIR}}/gstack-review-log '{"skill":"plan-design-review","timestamp":"TIMESTAMP","status":"STATUS","initial_score":N,"overall_score":N,"unresolved":N,"decisions_made":N,"commit":"COMMIT"}'
```

Substitute values from the Completion Summary:

- TIMESTAMP: current ISO 8601 datetime.
- STATUS: `clean` if overall score is 8+ and unresolved is 0; otherwise `issues_open`.
- initial_score: initial overall design score before fixes, 0-10.
- overall_score: final overall design score after fixes, 0-10.
- unresolved: number of unresolved design decisions.
- decisions_made: number of design decisions added to the plan.
- COMMIT: output of `git rev-parse --short HEAD`.
