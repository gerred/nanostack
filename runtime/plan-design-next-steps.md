## Next Steps - Review Chaining

After displaying the Review Readiness Dashboard, recommend the next review or
reviews based on what this design review discovered. Read the dashboard output
to see which reviews have already been run and whether they are stale.

Recommend `/plan-eng-review` if eng review is not skipped globally. Check the
dashboard output for `skip_eng_review`. If it is `true`, eng review is opted
out, so do not recommend it. Otherwise, eng review is the required shipping gate.
If this design review added significant interaction specifications, new user
flows, or changed the information architecture, emphasize that eng review needs
to validate the architectural implications. If an eng review already exists but
the commit hash shows it predates this design review, note that it may be stale
and should be re-run.

Consider recommending `/plan-ceo-review`, but only if this design review
revealed fundamental product direction gaps. Specifically: if the overall design
score started below 4/10, if the information architecture had major structural
problems, or if the review surfaced questions about whether the right problem is
being solved. Also require that no CEO review exists in the dashboard. This is a
selective recommendation; most design reviews should not trigger a CEO review.

If both are needed, recommend eng review first because it is the required gate.

Recommend design exploration skills when appropriate. `/design-shotgun` and
`/design-html` produce design artifacts, not application code. They belong in
plan mode alongside reviews. If this design review found visual issues that
would benefit from exploring new directions, recommend `/design-shotgun`. If
approved mockups exist and need to be turned into working HTML, recommend
`/design-html`.

Use AskUserQuestion to present the next step. Include only applicable options:

- A) Run /plan-eng-review next (required gate)
- B) Run /plan-ceo-review (only if fundamental product gaps found)
- C) Run /design-shotgun - explore visual design variants for issues found
- D) Run /design-html - generate Pretext-native HTML from approved mockups
- E) Skip - I'll handle next steps manually

## Formatting Rules

- Number issues as 1, 2, 3 and letter options as A, B, C.
- Label with number plus letter, for example `3A` or `3B`.
- Use one sentence max per option.
- After each pass, pause and wait for feedback.
- Rate before and after each pass for scannability.
