## Priority Hierarchy Under Context Pressure

Step 0 > Developer Persona > Empathy Narrative > Competitive Benchmark >
Magical Moment Design > TTHW Assessment > Error quality > Getting started >
API/CLI ergonomics > everything else.

Never skip Step 0, the persona interrogation, or the empathy narrative. These
are the highest-leverage outputs.

## Pre-Review System Audit

Before Step 0, gather context about the developer-facing product.

```bash
git log --oneline -15
git diff $(git merge-base HEAD main 2>/dev/null || echo HEAD~10) --stat 2>/dev/null
```

Then read:

- The plan file, current plan, or branch diff.
- `CLAUDE.md` for project conventions.
- `README.md` for the current getting-started experience.
- Any existing `docs/` directory structure.
- `package.json` or equivalent install/distribution metadata.
- `CHANGELOG.md` if it exists.

DX artifacts scan:

- Getting-started guides: grep README for "Getting Started", "Quick Start",
  and "Installation".
- CLI help text: grep for `--help`, `usage:`, and `commands:`.
- Error message patterns: grep for `throw new Error`, `console.error`, and
  error classes.
- Existing `examples/` or `samples/` directories.

### Design Doc Check

```bash
setopt +o nomatch 2>/dev/null || true
SLUG=$({{BIN_DIR}}/gstack-slug 2>/dev/null | awk -F= '/^SLUG=/{print $2}')
[ -z "$SLUG" ] && SLUG=$(basename "$(git rev-parse --show-toplevel 2>/dev/null || pwd)")
BRANCH=$(git rev-parse --abbrev-ref HEAD 2>/dev/null | tr '/' '-' || echo 'no-branch')
DESIGN=$(ls -t ~/.gstack/projects/$SLUG/*-$BRANCH-design-*.md 2>/dev/null | head -1)
[ -z "$DESIGN" ] && DESIGN=$(ls -t ~/.gstack/projects/$SLUG/*-design-*.md 2>/dev/null | head -1)
[ -n "$DESIGN" ] && echo "Design doc found: $DESIGN" || echo "No design doc found"
```

If a design doc exists, read it.

Map:

- Developer-facing surface area of this plan.
- Developer product type: API, CLI, SDK, library, framework, platform, or docs.
- Existing docs, examples, and error messages.
