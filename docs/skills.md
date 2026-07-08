# Skill Index

Compact index for every user-facing gstack skill. The previous long-form deep
dives are preserved byte-for-byte at `docs/skills.md.gz`; inspect them with:

```bash
gzip -cd docs/skills.md.gz
```

Canonical behavior lives in each `*/SKILL.md.tmpl` and generated `*/SKILL.md`.
Regenerate skill docs with `bun run gen:skill-docs`.

## Plan And Product

| Skill | Role | Use when |
|---|---|---|
| `/office-hours` | YC office hours | Reframe an idea before implementation. |
| `/plan-ceo-review` | CEO / founder review | Challenge product scope and find the highest-leverage version. |
| `/plan-eng-review` | Engineering review | Lock architecture, data flow, edge cases, and tests. |
| `/plan-design-review` | Design plan review | Rate and revise a design plan before implementation. |
| `/plan-devex-review` | DX plan review | Review onboarding, TTHW, docs, and developer workflow before shipping. |
| `/plan-tune` | Question tuner | Adjust AskUserQuestion sensitivity and inspect question behavior. |
| `/autoplan` | Review pipeline | Run CEO, design, engineering, and DX plan review in sequence. |
| `/design-consultation` | Design system partner | Create a project design system from scratch. |

## Implementation And Review

| Skill | Role | Use when |
|---|---|---|
| `/review` | Staff engineer | Review a diff for bugs, regressions, security risks, and missing tests. |
| `/codex` | Second opinion | Ask OpenAI Codex for review, challenge, or consultation from Claude-hosted flows. |
| `/investigate` | Debugger | Find root cause before fixing a bug. |
| `/qa` | QA lead | Test a web app, fix bugs, commit each fix, and re-verify. |
| `/qa-only` | QA reporter | Test and report without modifying code. |
| `/design-review` | Designer who codes | Audit and fix live UI quality issues. |
| `/design-shotgun` | Design explorer | Generate multiple design directions and compare them. |
| `/design-html` | Design engineer | Generate production-quality Pretext-native HTML/CSS. |
| `/devex-review` | Live DX auditor | Walk the real onboarding flow and measure developer friction. |
| `/browse` | Browser QA surface | Drive headless Chromium with real clicks, screenshots, refs, and assertions. |
| `/scrape` | Browser data extractor | Pull structured data from pages, using codified browser-skills when available. |
| `/skillify` | Browser-skill codifier | Turn a successful `/scrape` prototype into a reusable browser-skill. |

For the full browser command reference, see [BROWSER.md](../BROWSER.md).

## Release And Deploy

| Skill | Role | Use when |
|---|---|---|
| `/ship` | Release engineer | Run checks, bump version, update changelog, push, and open a PR. |
| `/land-and-deploy` | Release engineer | Merge a PR, wait for CI/deploy, and verify production. |
| `/canary` | SRE | Monitor a live deploy for errors, regressions, and page failures. |
| `/benchmark` | Performance engineer | Measure page speed, Core Web Vitals, and resource changes. |
| `/landing-report` | Queue dashboard | Inspect claimed version slots and sibling workspace WIP. |
| `/document-release` | Technical writer | Update docs after shipping. |
| `/setup-deploy` | Deploy configurator | Detect and save production deploy settings. |
| `/gstack-upgrade` | Self-updater | Upgrade gstack and summarize what changed. |

## Operations And Memory

| Skill | Role | Use when |
|---|---|---|
| `/context-save` | Save state | Capture git state, decisions, and remaining work for later sessions. |
| `/context-restore` | Restore state | Resume from saved context across sessions or workspaces. |
| `/learn` | Memory manager | Review, search, prune, or export project learnings. |
| `/retro` | Weekly retro | Analyze recent work, contributors, trends, and test health. |
| `/health` | Code quality dashboard | Run project checks and compute a quality score. |
| `/benchmark-models` | Model benchmark | Compare Claude, GPT/Codex, and Gemini on the same skill prompt. |
| `/cso` | Security officer | Run infrastructure-first security review and threat modeling. |
| `/setup-gbrain` | Memory setup | Install and configure gbrain for this agent. |
| `/sync-gbrain` | Memory sync | Refresh gbrain with the repo's code and search guidance. |
| `/pair-agent` | Remote agent bridge | Pair another agent with the local browser session. |
| `/open-gstack-browser` | Visible browser | Launch the headed GStack Browser with sidebar. |
| `/setup-browser-cookies` | Session importer | Import real browser cookies into headless browser testing. |
| `/make-pdf` | PDF generator | Turn markdown into a polished PDF. |

## Safety And Scope

| Skill | Role | Use when |
|---|---|---|
| `/careful` | Safety guardrails | Warn before destructive commands. |
| `/freeze` | Edit boundary | Restrict edits to one directory. |
| `/guard` | Full safety mode | Combine destructive-command warnings with a directory edit boundary. |
| `/unfreeze` | Unlock edits | Remove a freeze boundary. |
