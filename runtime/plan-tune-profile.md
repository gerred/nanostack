# Plan Tune Profile, Gap, And Stats

Use this workflow for "show my profile", "show my vibe", "show the gap", and
"stats". Present JSON as plain English; do not dump raw profile data unless the
user asks.

## Inspect Profile

```bash
{{BIN_DIR}}/gstack-developer-profile --profile
{{BIN_DIR}}/gstack-developer-profile --vibe
```

Translate `declared` values by band:
- `0.0-0.3` = low. Example: `scope_appetite` low means "small scope, ship fast".
- `0.3-0.7` = balanced.
- `0.7-1.0` = high. Example: `scope_appetite` high means "boil the ocean".

Format each declared dimension as:
`**scope_appetite:** 0.8 (boil the ocean - you prefer the complete version with edge cases covered)`

Show inferred values only when the calibration gate passes:
`sample_size >= 20 AND skills_covered >= 3 AND question_ids_covered >= 8 AND days_span >= 7`.
When calibrated, show declared and observed side by side:
`**scope_appetite:** declared 0.8 (boil the ocean) <-> observed 0.72 (close)`.

Gap words:
- `0.0-0.1` = close
- `0.1-0.3` = drift
- `0.3+` = mismatch

If not calibrated, say how much observed data is still missing: sample events,
skills, question IDs, and days. Do not imply inferred values are reliable.

Show the vibe one-word label plus one-line description only when either the
calibration gate passes or declared values exist.

## Show Gap

```bash
{{BIN_DIR}}/gstack-developer-profile --gap
```

For each dimension where both declared and inferred exist:
- `gap < 0.1`: "close - your actions match what you said"
- `gap 0.1-0.3`: "drift - some mismatch, not dramatic"
- `gap > 0.3`: "mismatch - your behavior disagrees with your self-description"

Never auto-update declared values from observed behavior. In v1, the gap is
reporting only; the user decides whether declared is wrong or behavior is wrong.

## Stats

```bash
{{BIN_DIR}}/gstack-question-preference --stats
eval "$({{BIN_DIR}}/gstack-slug 2>/dev/null)"
eval "$({{BIN_DIR}}/gstack-paths)"
_LOG="$GSTACK_STATE_ROOT/projects/$SLUG/question-log.jsonl"
[ -f "$_LOG" ] && echo "TOTAL_LOGGED: $(wc -l < "$_LOG" | tr -d ' ')" || echo "TOTAL_LOGGED: 0"
{{BIN_DIR}}/gstack-developer-profile --profile | bun -e "
  const p = JSON.parse(await Bun.stdin.text());
  const d = p.inferred?.diversity || {};
  console.log('SKILLS_COVERED: ' + (d.skills_covered ?? 0));
  console.log('QUESTIONS_COVERED: ' + (d.question_ids_covered ?? 0));
  console.log('DAYS_SPAN: ' + (d.days_span ?? 0));
  console.log('CALIBRATED: ' + (p.inferred?.sample_size >= 20 && d.skills_covered >= 3 && d.question_ids_covered >= 8 && d.days_span >= 7));
"
```

Present a compact summary with calibration status, for example: "5 more events
across 2 more skills and you'll be calibrated" or "you're calibrated".
