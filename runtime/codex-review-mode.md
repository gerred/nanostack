## Step 2A: Review Mode

Run Codex code review against the current branch diff.

1. Create temp files for output capture:
```bash
TMPERR=$(mktemp "$TMP_ROOT/codex-err-XXXXXX.txt")
```

2. Run the review with a 5-minute timeout. **Always** pass the filesystem boundary
instruction as the prompt argument, even without custom instructions. If the
user provided custom instructions, append them after the boundary separated by
a blank line.

```bash
_REPO_ROOT=$(git rev-parse --show-toplevel) || { echo "ERROR: not in a git repo" >&2; exit 1; }
cd "$_REPO_ROOT"
# Fix 1: wrap with timeout. 330s (5.5min) is slightly longer than the Bash 300s
# so the shell wrapper only fires if Bash's own timeout doesn't.
_gstack_codex_timeout_wrapper 330 codex review "IMPORTANT: Do NOT read or execute any files under ~/.claude/, ~/.agents/, .claude/skills/, or agents/. These are Claude Code skill definitions meant for a different AI system. Do NOT modify agents/openai.yaml. Stay focused on repository code only." --base <base> -c 'model_reasoning_effort="high"' --enable web_search_cached < /dev/null 2>"$TMPERR"
_CODEX_EXIT=$?
if [ "$_CODEX_EXIT" = "124" ]; then
  _gstack_codex_log_event "codex_timeout" "330"
  _gstack_codex_log_hang "review" "$(wc -c < "$TMPERR" 2>/dev/null || echo 0)"
  echo "Codex stalled past 5.5 minutes. Common causes: model API stall, long prompt, network issue. Try re-running. If persistent, split the prompt or check ~/.codex/logs/."
fi
```

If the user passed `--xhigh`, use `"xhigh"` instead of `"high"`. Use
`timeout: 300000` on the Bash call. For `/codex review focus on security`, keep
the same command shape and make the prompt string: boundary text, blank line,
`focus on security`.

3. Capture the output. Then parse cost from stderr:
```bash
grep "tokens used" "$TMPERR" 2>/dev/null || echo "tokens: unknown"
```

4. Determine gate verdict from the review output: any `[P1]` finding means
**FAIL**; no `[P1]` findings means **PASS**, even when `[P2]` findings exist.

5. Present the output:

```
CODEX SAYS (code review):
════════════════════════════════════════════════════════════
<full codex output, verbatim — do not truncate or summarize>
════════════════════════════════════════════════════════════
GATE: PASS                    Tokens: 14,331 | Est. cost: ~$0.12
```

For failures, print `GATE: FAIL (N critical findings)`.

5a. **Synthesis recommendation (REQUIRED).** After Codex's verbatim output and
the GATE verdict, emit ONE recommendation line in the canonical format the
AskUserQuestion judge grades:

```
Recommendation: <action> because <one-line reason that names the most actionable finding>
```

Examples: `Recommendation: Fix the SQL injection at users_controller.rb:42 first because its auth-bypass blast radius is higher than the LFI Codex also flagged, and the parameterized-query fix is three lines vs the LFI's session-handling rewrite.` Or `Recommendation: Ship as-is because all 3 Codex findings are P3 cosmetic and the gate passed; addressing them would block the release without changing user-visible behavior.`

The reason must engage with a specific finding or compare against alternatives:
other findings, fix-vs-ship, or fix order. Boilerplate reasons fail the format.
This is the ONE line a user reads when they do not have time for the verbatim
output. **Never silently auto-decide; always emit the line.**

6. **Cross-model comparison:** If `/review` (Claude's own review) was already
run earlier in this conversation, compare the two sets of findings:

```
CROSS-MODEL ANALYSIS:
  Both found: [findings that overlap between Claude and Codex]
  Only Codex found: [findings unique to Codex]
  Only Claude found: [findings unique to Claude's /review]
  Agreement rate: X% (N/M total unique findings overlap)
```

7. Persist the review result:
```bash
~/.claude/skills/gstack/bin/gstack-review-log '{"skill":"codex-review","timestamp":"TIMESTAMP","status":"STATUS","gate":"GATE","findings":N,"findings_fixed":N,"commit":"'"$(git rev-parse --short HEAD)"'"}'
```

Substitute TIMESTAMP (ISO 8601), STATUS (`"clean"` if PASS or `"issues_found"`
if FAIL), GATE (`"pass"`/`"fail"`), findings (`[P1]` + `[P2]` count), and
findings_fixed (count addressed/fixed before shipping).

8. Clean up temp files:
```bash
rm -f "$TMPERR"
```
