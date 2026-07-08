# Claude Challenge Mode

Use this workflow for `/claude challenge` or `/claude challenge <focus>`.
Challenge mode runs nested Claude on the current branch diff with no tools.

## Capture Diff

Use the same base-diff capture as review mode:

```bash
_REPO_ROOT=$(git rev-parse --show-toplevel) || { echo "ERROR: not in a git repo" >&2; exit 1; }
cd "$_REPO_ROOT"
DIFF_FILE=$(mktemp /tmp/gstack-claude-diff-XXXXXX.patch)
git fetch origin <base> --quiet 2>/dev/null || true
git diff "origin/<base>" > "$DIFF_FILE" 2>/dev/null || git diff "<base>" > "$DIFF_FILE"
```

If the diff file is empty, stop with the same no-changes message as review mode.

## Build Prompt

Write the prompt to `$PROMPT_FILE`; never interpolate user text into the shell command:

```bash
cat > "$PROMPT_FILE" <<'EOF'
You are an adversarial Claude Code reviewer. Try to break this change before users do.
Find edge cases, race conditions, security holes, resource leaks, silent data
corruption, bad error handling, and operational failure modes. Be thorough. No
compliments. If the user provided a focus area, prioritize it.

Focus area, if any:
<focus>

DIFF:
EOF
cat "$DIFF_FILE" >> "$PROMPT_FILE"
```

## Run, Output, Cleanup

Run nested Claude tool-less:

```bash
cat "$PROMPT_FILE" | claude -p --output-format json --disable-slash-commands --tools "" > "$RESP_FILE" 2>"$ERR_FILE"
```

If stderr contains `auth`, `login`, or `unauthorized`, surface the Claude authentication failure message from the skill.

Parse `$RESP_FILE` with the shared JSON parser, then present:

```text
CLAUDE SAYS (adversarial challenge):
============================================================
<parsed result from RESP_FILE>
============================================================
```

```bash
rm -f "$DIFF_FILE" "$PROMPT_FILE" "$RESP_FILE" "$ERR_FILE"
```
