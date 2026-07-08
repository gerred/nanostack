# Claude Consult Mode

Use this workflow for `/claude` or `/claude <question>`.
Consult mode may inspect repository files, but only with read-only tools.

## Session

```bash
cat .context/claude-session-id 2>/dev/null || echo "NO_SESSION"
```

If a session exists, ask whether to continue it or start fresh.

## Build Prompt

Write the prompt to `$PROMPT_FILE`; never interpolate user text into the shell command:

```bash
cat > "$PROMPT_FILE" <<'EOF'
You are Claude Code acting as an independent outside voice for this repository.
Answer the user's question directly. You may inspect repository files with Read,
Grep, and Glob only. Do not use Bash. Do not edit or write files. Do not invoke
slash commands or gstack skills.

USER QUESTION:
<user prompt>
EOF
```

## Run Nested Claude

New session:

```bash
cat "$PROMPT_FILE" | claude -p --output-format json --disable-slash-commands --allowedTools Read,Grep,Glob --disallowedTools Bash,Edit,Write > "$RESP_FILE" 2>"$ERR_FILE"
```

Resumed session:

```bash
cat "$PROMPT_FILE" | claude -p --resume "<session-id>" --output-format json --disable-slash-commands --allowedTools Read,Grep,Glob --disallowedTools Bash,Edit,Write > "$RESP_FILE" 2>"$ERR_FILE"
```

If stderr contains `auth`, `login`, or `unauthorized`, surface the Claude authentication failure message from the skill.

## Save Session, Output, Cleanup

```bash
SESSION_ID=$(python3 - "$RESP_FILE" <<'PY'
import json, sys
try:
    obj = json.load(open(sys.argv[1]))
    print(obj.get("session_id") or "")
except Exception:
    print("")
PY
)
if [ -n "$SESSION_ID" ]; then
  mkdir -p .context
  printf "%s\n" "$SESSION_ID" > .context/claude-session-id
fi
```

Parse `$RESP_FILE` with the shared JSON parser, then present:

```text
CLAUDE SAYS (consult):
============================================================
<parsed result from RESP_FILE>
============================================================
Session saved - run /claude again to continue this conversation.
```

```bash
rm -f "$PROMPT_FILE" "$RESP_FILE" "$ERR_FILE"
```
