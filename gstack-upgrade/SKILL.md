---
name: gstack-upgrade
version: 1.1.0
description: |
  Upgrade gstack. Detect install type, update global or vendored copies, run
  setup and migrations, and summarize what's new. Use for "upgrade gstack",
  "update gstack", or "get latest version".
  Voice triggers (speech-to-text aliases): "upgrade the tools", "update the tools", "gee stack upgrade", "g stack upgrade".
triggers:
  - upgrade gstack
  - update gstack version
  - get latest gstack
allowed-tools:
  - Bash
  - Read
  - Write
  - AskUserQuestion
---
<!-- GENERATED from SKILL.md.tmpl; edit template; regenerate with bun run gen:skill-docs -->
# /gstack-upgrade

Upgrade gstack and show what changed.

## Inline upgrade flow

Run: `~/.claude/skills/gstack/bin/gstack-skill-guidance -x gstack-upgrade-flow 2>/dev/null || echo "GSTACK_UPGRADE_FLOW_ERROR"`
