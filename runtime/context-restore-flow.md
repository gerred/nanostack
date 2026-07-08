# Context Restore Flow

For `/context-restore` or `/context-restore <title-fragment-or-number>`.

## Step 1: Find Saved Contexts

```bash
eval "$({{BIN_DIR}}/gstack-slug 2>/dev/null)" && mkdir -p ~/.gstack/projects/$SLUG
eval "$({{BIN_DIR}}/gstack-paths)"
CHECKPOINT_DIR="$GSTACK_STATE_ROOT/projects/$SLUG/checkpoints"
if [ ! -d "$CHECKPOINT_DIR" ]; then
  echo "NO_CHECKPOINTS"
else
  # Filename YYYYMMDD-HHMMSS prefix is canonical; mtime is not.
  # Empty input must not fall back to listing cwd. Cap at 20.
  FILES=$(find "$CHECKPOINT_DIR" -maxdepth 1 -name "*.md" -type f 2>/dev/null | sort -r | head -20)
  if [ -z "$FILES" ]; then
    echo "NO_CHECKPOINTS"
  else
    echo "$FILES"
  fi
fi
```

Candidates include every `.md` file in `checkpoints/`, regardless of branch.

## Step 2: Load The Right File

- If the user specified a title fragment or number, pick that candidate.
- Otherwise load the first `sort -r` result: newest by `YYYYMMDD-HHMMSS` filename prefix.
- Read the chosen file and present:

```text
RESUMING CONTEXT
════════════════════════════════════════
Title:       {title}
Branch:      {branch from frontmatter}
Saved:       {timestamp, human-readable}
Duration:    Last session was {formatted duration} (if available)
Status:      {status}
════════════════════════════════════════

### Summary
{summary from saved file}

### Remaining Work
{remaining work items}

### Notes
{notes}
```

If current branch differs from the saved branch, note the saved branch, current branch, and that switching branches may help.

## Step 3: Offer Next Steps

AskUserQuestion:

- A) Continue working on the remaining items
- B) Show the full saved file
- C) Just needed the context, thanks

If A, suggest the first remaining item.

## Empty State

If Step 1 prints `NO_CHECKPOINTS`, say:

"No saved contexts yet. Run `/context-save` first to save your current working state, then `/context-restore` will find it."
