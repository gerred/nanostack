# Document Release Audit Workflow

## Step 1: Pre-flight & diff analysis

- Check the current branch. If on the base branch, abort with: "You're on the base branch. Run from a feature branch."
- Gather change context:

```bash
git diff <base>...HEAD --stat
git log <base>..HEAD --oneline
git diff <base>...HEAD --name-only
```

- Discover documentation files:

```bash
find . -maxdepth 2 -name "*.md" -not -path "./.git/*" -not -path "./node_modules/*" -not -path "./.gstack/*" -not -path "./.context/*" | sort
```

- Classify changed work as new features, changed behavior, removed functionality, or infrastructure.
- Output: `Analyzing N files changed across M commits. Found K documentation files to review.`

## Step 2: Per-file documentation audit

Read each documentation file before editing and cross-reference it against the diff.

Use generic heuristics:
- `README.md`: features, capabilities, install/setup, examples, demos, usage, troubleshooting.
- `ARCHITECTURE.md`: diagrams, components, design decisions, and why explanations. Be conservative; update only contradictions clearly proven by the diff.
- `CONTRIBUTING.md`: run a new-contributor smoke test against setup commands, test tiers, workflow descriptions, and anything likely to confuse first-time contributors.
- `CLAUDE.md` / project instructions: project structure, commands, scripts, build/test instructions, and package manager details.
- Other `.md` files: infer purpose and audience, then check whether the diff contradicts the document.

For each file classify needed work:
- **Auto-update**: factual corrections clearly warranted by the diff, including table/list additions, path fixes, count changes, and project structure updates.
- **Ask user**: narrative changes, section removal, security model changes, large rewrites over roughly 10 lines, ambiguous relevance, or entirely new sections.

## Step 3: Apply auto-updates

Make clear factual updates directly with `Edit`.

For each modified file, output a specific one-line summary, for example:
`README.md: added /new-skill to skills table, updated skill count from 9 to 10.`

Never auto-update:
- README introduction or project positioning.
- ARCHITECTURE philosophy or design rationale.
- Security model descriptions.
- Entire section removals from any document.

## Step 4: Ask about risky/questionable changes

For each risky or questionable update from Step 2, use AskUserQuestion with:
- Context: project name, branch, doc file, and review target.
- The specific documentation decision.
- `RECOMMENDATION: Choose [X] because [one-line reason]`.
- Options including `C) Skip - leave as-is`.

Apply approved changes immediately after each answer.
