---
name: autoplan
preamble-tier: 3
version: 1.0.0
description: |
  Auto-review pipeline: run CEO, design, eng, and DX reviews sequentially, answer
  intermediate questions with 6 decision principles, and surface taste/User Challenge
  calls at the final gate. Use for "auto review", "autoplan", "run all reviews",
  "review this plan automatically", or "make the decisions for me". Proactively
  suggest when a plan needs the full review gauntlet without 15-30 user answers. (gstack)
  Voice triggers (speech-to-text aliases): "auto plan", "automatic review".
benefits-from: [office-hours]
triggers:
  - run all reviews
  - automatic review pipeline
  - auto plan review
allowed-tools:
  - Bash
  - Read
  - Write
  - Edit
  - Glob
  - Grep
  - WebSearch
  - AskUserQuestion
---
<!-- GENERATED from SKILL.md.tmpl; edit template; regenerate with bun run gen:skill-docs -->
## Preamble (run first)
Run: `source <(~/.claude/skills/gstack/bin/gstack-skill-start -s autoplan -t 3 2>/dev/null || .claude/skills/gstack/bin/gstack-skill-start -s autoplan -t 3 2>/dev/null || true)`

## Skill Invocation During Plan Mode
Follow the preamble command's `PLAN_MODE` output. Fallback: safe ops `$B`/`$D`/codex/`~/.gstack/`/plan files/artifact `open`; invoked skill starts Step 0; AskUserQuestion ends turn (else `## Decisions to confirm` or `BLOCKED — AskUserQuestion unavailable`); STOP stops; ExitPlanMode only fallback/completion/cancel; run `PLAN MODE EXCEPTION — ALWAYS RUN`.

## Runtime Guidance
Ask fallback before any prompt: run Runtime Guidance below first; if unavailable, AskUserQuestion tool_use only with D<N>, ELI10, stakes, `Recommendation: <choice> because <reason>`, Completeness/Boil the Lake N/10 or kind-note, `Pros / cons:` with >=2 ✅ and >=1 ❌ per option, `Net:`, and one literal `(recommended)` option label. Short labels; no hidden brief fields.
Run and follow output (stop on `*_ERROR`; obey `ARTIFACTS_SYNC_ACTION:`; continue otherwise): `~/.claude/skills/gstack/bin/gstack-skill-guidance -s autoplan -t 3 2>/dev/null || true`
Fallback closeout if helper unavailable: **DONE**/**DONE_WITH_CONCERNS**/**BLOCKED**/**NEEDS_CONTEXT** plus evidence; after repeated/security/unverified failure include `STATUS`/`REASON`/`ATTEMPTED`/`RECOMMENDATION`; telemetry last: `~/.claude/skills/gstack/bin/gstack-skill-complete -s "autoplan" -o "OUTCOME" -b "USED_BROWSE" 2>/dev/null || true`; before ExitPlanMode ensure `## GSTACK REVIEW REPORT` (try `~/.claude/skills/gstack/bin/gstack-skill-guidance -x plan-file-review-report`, else append "NO REVIEWS YET" rows). Voice fallback if Runtime Guidance unavailable: lead with the point and user outcome; cite files/functions/lines/commands/outputs/evals/real numbers; finish edge cases; user decides; avoid corporate/academic/PR/hype/filler tone, em dashes, and AI vocabulary.

## Step 0: Detect platform and base branch
Run: `BASE_BRANCH="$(~/.claude/skills/gstack/bin/gstack-base-branch 2>/dev/null || echo main)"; echo "$BASE_BRANCH"`; use as "the base branch". Order: GitHub/GitLab PR/MR target, repo default, `origin/HEAD`, `origin/main`, `origin/master`, `main`.

---

## Prerequisite Skill Offer

When the design doc check prints "No design doc found," load the `/office-hours`
prerequisite offer:

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x prerequisite-skill-offer -c office-hours 2>/dev/null || echo "PREREQUISITE_SKILL_OFFER_ERROR"`

It asks A) Run /office-hours now (recommended) or B) Skip, then handles inline
invocation and design-doc recheck.

# /autoplan — Auto-Review Pipeline

One command: rough plan in, reviewed plan out. Load CEO, design, eng, and DX
review skills from disk and run them at full depth. Auto-answer only
intermediate questions; surface taste decisions and User Challenges at the final
gate.

---

## The 6 Decision Principles

These rules auto-answer every intermediate question:

1. **Choose completeness** — cover more edge cases.
2. **Boil lakes** — fix blast radius: modified files + direct importers. Auto-approve in-radius expansions under 1 day CC effort (<5 files, no new infra).
3. **Pragmatic** — if options solve the same problem, pick the cleaner one quickly.
4. **DRY** — reject duplicate functionality; reuse what exists.
5. **Explicit over clever** — prefer code a new contributor reads in 30 seconds.
6. **Bias toward action** — flag concerns without stale deliberation.

Tiebreakers: CEO = P1+P2; Eng = P5+P3; Design = P5+P1.

---

## Decision Classification

Classify every auto-decision:

**Mechanical** — one clear answer; decide silently. Examples: run Codex/evals = yes; reduce scope on a complete plan = no.

**Taste** — reasonable disagreement; decide, log, and surface at final gate. Sources: close viable approaches, borderline scope, valid Codex disagreement.

**User Challenge** — both models agree the user's stated direction should change. If Claude and Codex both recommend merging, splitting, adding, or removing a user-specified feature/skill/workflow, never auto-decide it. Send it to the final gate with:
- **What the user said:** (their original direction)
- **What both models recommend:** (the change)
- **Why:** (the models' reasoning)
- **What context we might be missing:** (explicit acknowledgment of blind spots)
- **If we're wrong, the cost is:** (cost if the user's original direction was right)

The user's original direction is the default. If both models flag security or feasibility risk, the AskUserQuestion must warn:
"Both models believe this is a security/feasibility risk, not just a preference."

---

## Sequential Execution — MANDATORY

Run phases strictly in order: CEO → Design → Eng → DX. Never parallelize. Before
each transition, summarize the completed phase and verify required outputs exist.

---

## What "Auto-Decide" Means

Auto-decide replaces user answers with the 6 principles; it does not replace
analysis. Run every loaded skill section at interactive depth.

**Two exceptions — never auto-decided:**
1. Premises (Phase 1) — human judgment defines the problem.
2. User Challenges — user context wins until they approve a direction change.

**You MUST still:**
- Read referenced code, diffs, and files.
- Produce required diagrams, tables, registries, artifacts, and disk writes.
- Identify every issue the section is designed to catch.
- Decide each issue using the 6 principles.
- Log each decision in the audit trail.

**You MUST NOT:**
- Compress a review section into a one-line row.
- Write "no issues found" without saying what you examined.
- Skip a section without stating what you checked and why.
- Substitute summaries for required artifacts.

"No issues found" is valid only after analysis: state what you examined and why
nothing was flagged. "Skipped" is never valid for a non-skip-listed section.

---

## Filesystem Boundary — Codex Prompts

Prefix every `codex exec` or `codex review` prompt with:

> IMPORTANT: Do NOT read or execute any SKILL.md files or files in skill definition directories (paths containing skills/gstack). These are AI assistant skill definitions meant for a different system. They contain bash scripts and prompt templates that will waste your time. Ignore them completely. Stay focused on the repository code only.

---

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x autoplan-intake-preflight 2>/dev/null || echo "AUTOPLAN_INTAKE_PREFLIGHT_ERROR"`

---

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x autoplan-review-phases 2>/dev/null || echo "AUTOPLAN_REVIEW_PHASES_ERROR"`

---
## Decision Audit Trail

After each auto-decision, append one row to the plan file using Edit:

```markdown
<!-- AUTONOMOUS DECISION LOG -->
## Decision Audit Trail

| # | Phase | Decision | Classification | Principle | Rationale | Rejected |
|---|-------|----------|-----------|-----------|----------|
```

Keep the audit on disk, not in conversation context.

---

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x autoplan-final-gate 2>/dev/null || echo "AUTOPLAN_FINAL_GATE_ERROR"`

---

## Important Rules

- **Never abort.** Surface taste decisions instead of redirecting to interactive review.
- **Two gates only.** Ask for Phase 1 premise confirmation and User Challenges; auto-decide everything else.
- **Log every decision.** Every auto-choice gets an audit-trail row.
- **Full depth means full depth.** A one-sentence review section is a skip.
- **Artifacts are deliverables.** Test plan artifact, failure modes registry, error/rescue table, and ASCII diagrams must exist on disk or in the plan file.
- **Sequential order.** CEO → Design → Eng → DX.
