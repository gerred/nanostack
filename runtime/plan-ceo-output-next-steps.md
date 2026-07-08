# Plan CEO Required Outputs And Next Steps

## Required Outputs

Produce these sections before completing the review:
- `"NOT in scope"`: deferred work with one-line rationale.
- `"What already exists"`: existing code/flows that partially solve each sub-problem and whether the plan reuses them.
- `"Dream state delta"`: where this plan leaves the product relative to the 12-month ideal.
- `Error & Rescue Registry`: every method that can fail, exception class, rescued status, rescue action, and user impact.
- `Failure Modes Registry`: table with `CODEPATH | FAILURE MODE | RESCUED? | TEST? | USER SEES? | LOGGED?`. Rows with `RESCUED=N`, `TEST=N`, and `USER SEES=Silent` are **CRITICAL GAP**.
- `Scope Expansion Decisions`: for EXPANSION and SELECTIVE EXPANSION, list accepted, deferred, and skipped proposals from Step 0D. Do not re-surface them; reference the persisted CEO plan.

## TODOs

Present each potential TODO as its own AskUserQuestion. Never batch TODOs. Never silently skip this step. Follow `.claude/skills/review/TODOS-format.md`.

For each TODO include What, Why, Pros, Cons, Context, effort estimate `S/M/L/XL (human team) -> with CC+gstack: S->S, M->S, L->M, XL->L`, Priority `P1/P2/P3`, and dependencies/blockers.

Options: **A)** Add to TODOS.md **B)** Skip - not valuable enough **C)** Build it now in this PR instead of deferring.

## Diagrams And Audits

Produce all diagrams that apply:
1. System architecture
2. Data flow, including shadow paths
3. State machine
4. Error flow
5. Deployment sequence
6. Rollback flowchart

Also list every ASCII diagram in files this plan touches and judge whether each is still accurate.

## Completion Summary

Fill the full CEO completion summary table:
- Mode selected: EXPANSION / SELECTIVE / HOLD / REDUCTION
- System Audit and Step 0 decisions
- Section 1-11 issue counts, with Section 11 marked SKIPPED when no UI scope exists
- NOT in scope, What already exists, Dream state delta
- Error/rescue registry and Failure modes critical gaps
- TODOS.md updates, scope proposals, CEO plan status, outside voice status, Lake Score
- Diagrams produced, stale diagrams found, unresolved decisions

If any AskUserQuestion goes unanswered, list it under `Unresolved Decisions`. Never silently default.

## Handoff Note Cleanup

After the Completion Summary, clean up branch handoff notes:

```bash
setopt +o nomatch 2>/dev/null || true
eval "$({{BIN_DIR}}/gstack-slug 2>/dev/null)"
rm -f ~/.gstack/projects/$SLUG/*-$BRANCH-ceo-handoff-*.md 2>/dev/null || true
```

## Review Log

Persist the review result. This writes to `~/.gstack/` and is a PLAN MODE EXCEPTION - ALWAYS RUN.

```bash
{{BIN_DIR}}/gstack-review-log '{"skill":"plan-ceo-review","timestamp":"TIMESTAMP","status":"STATUS","unresolved":N,"critical_gaps":N,"mode":"MODE","scope_proposed":N,"scope_accepted":N,"scope_deferred":N,"commit":"COMMIT"}'
```

Substitute:
- `TIMESTAMP`: current ISO 8601 datetime.
- `STATUS`: `clean` if 0 unresolved decisions and 0 critical gaps, else `issues_open`.
- `unresolved`: count from Unresolved Decisions.
- `critical_gaps`: count from Failure modes.
- `MODE`: SCOPE_EXPANSION / SELECTIVE_EXPANSION / HOLD_SCOPE / SCOPE_REDUCTION.
- `scope_proposed`, `scope_accepted`, `scope_deferred`: Step 0D counts, or 0 for HOLD/REDUCTION.
- `COMMIT`: `git rev-parse --short HEAD`.

## Review Readiness Dashboard

```bash
{{BIN_DIR}}/gstack-skill-guidance -x review-dashboard 2>/dev/null || echo "REVIEW_DASHBOARD_ERROR"
```

Follow the printed dashboard instructions. If REVIEW_DASHBOARD_ERROR prints, stop and report incomplete runtime guidance.

## Plan File Review Report

```bash
{{BIN_DIR}}/gstack-skill-guidance -x plan-file-review-report 2>/dev/null || echo "PLAN_FILE_REVIEW_REPORT_ERROR"
```

Follow the printed plan-file report instructions. Minimum rows: CEO Review, Codex Review, Eng Review, Design Review, and DX Review. If PLAN_FILE_REVIEW_REPORT_ERROR prints, stop and report incomplete runtime guidance.

## Next Steps - Review Chaining

After the dashboard, recommend follow-up reviews from evidence:
- Recommend `/plan-eng-review` unless `skip_eng_review=true`. If this CEO review expanded scope, changed architecture, or accepted expansions, say a fresh eng review is needed. If existing eng review predates this CEO review, mark it stale.
- Recommend `/plan-design-review` only when UI scope was detected. Skip in SCOPE REDUCTION mode.
- If both are needed, recommend eng review first.

Use AskUserQuestion with only applicable options:
- **A)** Run /plan-eng-review next
- **B)** Run /plan-design-review next
- **C)** Skip - I'll handle reviews manually

## docs/designs Promotion

For EXPANSION and SELECTIVE EXPANSION only, if the vision produced accepted scope expansions, ask:
"The vision from this review produced {N} accepted scope expansions. Want to promote it to a design doc in the repo?"
- **A)** Promote to `docs/designs/{FEATURE}.md`
- **B)** Keep in `~/.gstack/projects/` only
- **C)** Skip

If promoted, copy the CEO plan to `docs/designs/{FEATURE}.md`, create the directory if needed, and change the original CEO plan `status` from `ACTIVE` to `PROMOTED`.

## Formatting Rules

- Number issues as 1, 2, 3 and letter options as A, B, C.
- Label with number plus letter, for example `3A` or `3B`.
- Use one sentence max per option.
- After each section, pause and wait for feedback.
- Use **CRITICAL GAP** / **WARNING** / **OK** for scannability.
