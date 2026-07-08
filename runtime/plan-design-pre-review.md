## Pre-Review System Audit

Before reviewing the plan, gather context:

```bash
git log --oneline -15
git diff <base> --stat
```

Then read:

- The plan file, from the current plan or branch diff.
- `CLAUDE.md` for project conventions.
- `DESIGN.md`, if it exists. All design decisions calibrate against it.
- `TODOS.md` for design-related TODOs this plan touches.

Map:

- What is the UI scope of this plan: pages, components, interactions?
- Does a `DESIGN.md` exist? If not, flag it as a gap.
- Are there existing design patterns in the codebase to align with?
- What prior design reviews exist? Check `reviews.jsonl`.

Retrospective check: check git log for prior design review cycles. If areas were
previously flagged for design issues, be more aggressive reviewing them now.

UI scope detection: analyze the plan. If it involves none of new UI screens or
pages, changes to existing UI, user-facing interactions, frontend framework
changes, or design system changes, tell the user: "This plan has no UI scope. A
design review isn't applicable." Then exit early. Do not force design review on
a backend change.

Report findings before proceeding to Step 0.
