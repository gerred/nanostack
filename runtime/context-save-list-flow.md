# Context Save List Flow

Use for `/context-save list` and `/context-save list --all`.

Run exactly one discovery command.

Default (`/context-save list`): current branch only. Filter before printing paths;
do not run unfiltered `find` or `Read` first, so other branch filenames never
appear in tool output.

```bash
eval "$({{BIN_DIR}}/gstack-slug 2>/dev/null)"
eval "$({{BIN_DIR}}/gstack-paths)"
CURRENT_BRANCH=$(git branch --show-current 2>/dev/null || git rev-parse --abbrev-ref HEAD 2>/dev/null || echo "$BRANCH")
CHECKPOINT_DIR="$GSTACK_STATE_ROOT/projects/$SLUG/checkpoints"
[ -d "$CHECKPOINT_DIR" ] || { echo "NO_CHECKPOINTS"; exit 0; }
echo "CHECKPOINT_DIR=$CHECKPOINT_DIR"
find "$CHECKPOINT_DIR" -maxdepth 1 -name "*.md" -type f 2>/dev/null | sort -r | while IFS= read -r file; do
  branch=$(awk '/^---$/{fm++;next} fm==1&&/^branch:/{sub(/^branch:[[:space:]]*/,"");print;exit} fm>1{exit}' "$file")
  [ "$branch" = "$CURRENT_BRANCH" ] && printf "%s\n" "$file"
done
```

For `--all`, use the same setup and replace the filtered loop with the bare
`find "$CHECKPOINT_DIR" -maxdepth 1 -name "*.md" -type f 2>/dev/null | sort -r`.

Read only printed paths. Use `find | sort -r`, not `ls -1t`: filename timestamp
is canonical order. Parse frontmatter `status`, `branch`, `timestamp`; parse
title from the filename after the timestamp prefix.

Default heading:

```text
SAVED CONTEXTS ({branch} branch)
#  Date        Title                    Status
```

`--all` heading:

```text
SAVED CONTEXTS (all branches)
#  Date        Title                    Branch              Status
```

If no paths print, say: `No saved contexts yet. Run /context-save to save your current working state.`
