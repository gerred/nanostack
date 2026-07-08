# DevEx Review Audit Workflow

## Scope, Target Discovery, And Baseline

Browse can test web surfaces: docs, API playgrounds, dashboards, signup flows, interactive tutorials, and error pages.

Browse cannot test CLI install friction, terminal output quality, local setup, email verification, credentialed auth, offline behavior, build times, or IDE integration. Use bash for CLI `--help`, README, CHANGELOG, and config evidence; otherwise mark the dimension `INFERRED`. Never guess.

Step 0:
1. Read `CLAUDE.md` for project URL, docs URL, and CLI install command.
2. Read `README.md` for getting started instructions.
3. Read `package.json` or equivalent for install commands.
4. If URLs are missing, AskUserQuestion: `What's the URL for the docs/product I should test?`

Boomerang baseline:

```bash
eval "$({{BIN_DIR}}/gstack-slug 2>/dev/null)"
{{BIN_DIR}}/gstack-review-read 2>/dev/null | grep plan-devex-review || echo "NO_PRIOR_PLAN_REVIEW"
```

If prior `/plan-devex-review` scores exist, show them before live testing and use them for the boomerang comparison.

## Step 1: Getting Started Audit

Navigate to the docs or landing page via browse and screenshot it.

```text
GETTING STARTED AUDIT
=====================
Step 1: [what dev does]          Time: [est]  Friction: [low/med/high]  Evidence: [screenshot/bash output]
Step 2: [what dev does]          Time: [est]  Friction: [low/med/high]  Evidence: [screenshot/bash output]
...
TOTAL: [N steps, M minutes]
```

Score 0-10. Load only `## Pass 1` from `dx-hall-of-fame.md` for calibration.

## Step 2: API/CLI/SDK Ergonomics Audit

Test what you can:
- CLI: run `--help` via bash. Evaluate output quality, flag design, and discoverability.
- API playground: navigate via browse if one exists. Screenshot it.
- Naming: check consistency across the API surface.

Score 0-10. Load only `## Pass 2` from `dx-hall-of-fame.md`.

## Step 3: Error Message Audit

Trigger common error scenarios:
- Browse: navigate to 404 pages, submit invalid forms, try unauthenticated access.
- CLI: run with missing args, invalid flags, or bad input.

Screenshot each error. Score against the Elm/Rust/Stripe three-tier model. Load only `## Pass 3`.

## Step 4: Documentation Audit

Navigate the docs structure via browse:
- Check search functionality with 3 common queries.
- Verify code examples are copy-paste-complete.
- Check language switcher behavior.
- Check information architecture: can you find what you need in under 2 minutes?

Screenshot key findings. Score 0-10. Load only `## Pass 4`.

## Step 5: Upgrade Path Audit

Read via bash:
- CHANGELOG quality: clear, user-facing, migration notes.
- Migration guides: exist and step-by-step.
- Deprecation warnings in code: grep for deprecated/obsolete.

Score 0-10. Evidence: `INFERRED from files`. Load only `## Pass 5`.

## Step 6: Developer Environment Audit

Read via bash:
- README setup instructions: steps, prerequisites, platform coverage.
- CI/CD configuration: exists and documented.
- TypeScript types, if applicable.
- Test utilities and fixtures.

Score 0-10. Evidence: `INFERRED from files`. Load only `## Pass 6`.

## Step 7: Community & Ecosystem Audit

Browse:
- Community links: GitHub Discussions, Discord, Stack Overflow.
- GitHub issues: response time, templates, labels.
- Contributing guide.

Score 0-10. Evidence: `TESTED` where web-accessible, `INFERRED` otherwise.

## Step 8: DX Measurement Audit

Check for feedback mechanisms:
- Bug report templates.
- NPS or feedback widgets.
- Analytics on docs.

Score 0-10. Evidence: `INFERRED from files/pages`.

## DX Scorecard With Evidence

```text
+====================================================================+
|              DX LIVE AUDIT - SCORECARD                              |
+====================================================================+
| Dimension            | Score  | Evidence      | Method   |
|----------------------|--------|---------------|----------|
| Getting Started      | __/10  | [screenshots] | TESTED   |
| API/CLI/SDK          | __/10  | [screenshots] | PARTIAL  |
| Error Messages       | __/10  | [screenshots] | PARTIAL  |
| Documentation        | __/10  | [screenshots] | TESTED   |
| Upgrade Path         | __/10  | [file refs]   | INFERRED |
| Dev Environment      | __/10  | [file refs]   | INFERRED |
| Community            | __/10  | [screenshots] | TESTED   |
| DX Measurement       | __/10  | [file refs]   | INFERRED |
+--------------------------------------------------------------------+
| TTHW (measured)      | __ min | [step count]  | TESTED   |
| Overall DX           | __/10  |               |          |
+====================================================================+
```

## Boomerang Comparison

If `/plan-devex-review` scores exist from the baseline check, compare plan against reality:

```text
PLAN vs REALITY
================
| Dimension        | Plan Score | Live Score | Delta | Alert |
|------------------|------------|------------|-------|-------|
| Getting Started  | __/10      | __/10      | __    | WARN/OK |
| API/CLI/SDK      | __/10      | __/10      | __    | WARN/OK |
| Error Messages   | __/10      | __/10      | __    | WARN/OK |
| Documentation    | __/10      | __/10      | __    | WARN/OK |
| Upgrade Path     | __/10      | __/10      | __    | WARN/OK |
| Dev Environment  | __/10      | __/10      | __    | WARN/OK |
| Community        | __/10      | __/10      | __    | WARN/OK |
| DX Measurement   | __/10      | __/10      | __    | WARN/OK |
| TTHW             | __ min     | __ min     | __ min| WARN/OK |
```

Flag any dimension where live score is more than 2 points below the plan score.

## Review Log, Next Steps, And Formatting

At the end, run:

```bash
{{BIN_DIR}}/gstack-review-log '{"skill":"devex-review","timestamp":"TIMESTAMP","status":"STATUS","overall_score":N,"product_type":"TYPE","tthw_measured":"TTHW","dimensions_tested":N,"dimensions_inferred":N,"boomerang":"YES_OR_NO","commit":"COMMIT"}'
```

Recommend specific fixes, re-running `/devex-review` after fixes, and re-running `/plan-devex-review` for the next developer-facing plan if boomerang gaps were significant.

Formatting:
- Number issues and letter options.
- Rate every dimension with evidence source.
- Screenshots are strongest; file references are acceptable; guesses are not.
