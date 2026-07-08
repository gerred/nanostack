## Prerequisite Skill Offer

Use when the parent skill's design doc check prints "No design doc found."

Ask the user via AskUserQuestion:

```text
D<N> - Prerequisite design doc

ELI10: I can review now, but /{{CHILD_SKILL}} first creates a short design doc with the problem, alternatives, and direction.
Stakes: Skipping is faster; running it lowers the risk of critiquing the wrong premise.
Recommendation: Run /{{CHILD_SKILL}} now because a per-feature design doc gives sharper input.
Note: options differ in kind, not coverage - no completeness score.

Pros / cons:
A) Run /{{CHILD_SKILL}} now (recommended)
- Clearer problem statement and explored alternatives; lower wrong-plan risk.
- Costs about 10 minutes before the main review starts.

B) Skip - proceed with standard review
- Starts immediately and keeps all later review gates.
- Higher chance of shallow premise review if context is thin.

Net: Choose /{{CHILD_SKILL}} when review quality matters more than setup time; skip when immediacy matters more.
```

Options:
- A) Run /{{CHILD_SKILL}} now (recommended)
- B) Skip - proceed with standard review

If they skip: "No worries - standard review. If you ever want sharper input, try /{{CHILD_SKILL}} first next time." Then proceed normally. Do not re-offer later in the session.

If they choose A, say: "Running /{{CHILD_SKILL}} inline. Once the design doc is ready, I'll pick up the review right where we left off." Then load child-skill invocation:

```bash
{{BIN_DIR}}/gstack-skill-guidance -x invoke-skill-inline -c {{CHILD_SKILL}} 2>/dev/null || echo "INVOKE_SKILL_INLINE_ERROR"
```

Follow printed child-skill instructions exactly. If INVOKE_SKILL_INLINE_ERROR prints, stop and report incomplete runtime guidance.

After /{{CHILD_SKILL}} completes, re-run the same Design Doc Check from the parent pre-review workflow. If a design doc is found, read it and continue the review. If none was produced or the user cancelled, proceed with standard review.
