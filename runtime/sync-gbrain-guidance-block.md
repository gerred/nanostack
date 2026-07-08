# Sync GBrain Guidance Block

## Step 4: Refresh `## GBrain Search Guidance` block in CLAUDE.md

Capability check:

```bash
SLUG="_capability_check_$$"
if [ -f ~/.gbrain/config.json ] && \
   gbrain --version 2>/dev/null | grep -q '^gbrain ' && \
   echo "ping" | gbrain put "$SLUG" >/dev/null 2>&1 && \
   gbrain search "ping" 2>/dev/null | grep -q "$SLUG"; then
  CAPABILITY_OK=1
else
  CAPABILITY_OK=0
fi
gbrain delete "$SLUG" 2>/dev/null || true
```

If `CAPABILITY_OK=1`, write or update exactly one machine-agnostic block in `CLAUDE.md`. Find the HTML-comment-delimited region and replace it; if absent, search for the heading and replace heading-to-next-`##` or EOF; if absent, append.

```markdown
## GBrain Search Guidance (configured by /sync-gbrain)
<!-- gstack-gbrain-search-guidance:start -->

GBrain is set up and synced on this machine. The agent should prefer gbrain
over Grep when the question is semantic or when you don't know the exact
identifier yet.

**This worktree is pinned to a worktree-scoped code source** via the
`.gbrain-source` file in the repo root (kubectl-style context). Any
`gbrain code-def`, `code-refs`, `code-callers`, `code-callees`, or `query`
call from anywhere under this worktree routes to that source by default —
no `--source` flag needed. Conductor sibling worktrees of the same repo
each have their own pin and their own indexed pages, so semantic results
match the actual code on disk in this worktree.

Two indexed corpora available via the `gbrain` CLI:
- This worktree's code (auto-pinned via `.gbrain-source`).
- `~/.gstack/` curated memory (registered as `gstack-brain-<user>` source via
  the existing federation pipeline).

Prefer gbrain when:
- "Where is X handled?" / semantic intent, no exact string yet:
    `gbrain search "<terms>"` or `gbrain query "<question>"`
- "Where is symbol Y defined?" / symbol-based code questions:
    `gbrain code-def <symbol>` or `gbrain code-refs <symbol>`
- "What calls Y?" / "What does Y depend on?":
    `gbrain code-callers <symbol>` / `gbrain code-callees <symbol>`
- "What did we decide last time?" / past plans, retros, learnings:
    `gbrain search "<terms>" --source gstack-brain-<user>`

Grep is still right for known exact strings, regex, multiline patterns, and
file globs. Run `/sync-gbrain` after meaningful code changes; for ongoing
auto-sync across all worktrees, run `gbrain autopilot --install` once per
machine — gbrain's daemon handles incremental refresh on a schedule.

<!-- gstack-gbrain-search-guidance:end -->
```

Atomic write: write the new `CLAUDE.md` to `CLAUDE.md.sync-gbrain.tmp`, then `mv` over the original.

If `CAPABILITY_OK=0`, remove only the start/end-marker region if present. Keep `## GBrain Configuration`; it is an install record, not a capability claim.

Do not crash if `CLAUDE.md` is missing or unwritable; log a warning and continue.
