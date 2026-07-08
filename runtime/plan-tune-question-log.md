# Plan Tune Question Log Review

Use this workflow when the user asks to review recent questions, inspect what
they have been asked, or see which prompts they tend to override.

## Read The Log

```bash
eval "$({{BIN_DIR}}/gstack-slug 2>/dev/null)"
eval "$({{BIN_DIR}}/gstack-paths)"
_LOG="$GSTACK_STATE_ROOT/projects/$SLUG/question-log.jsonl"
if [ ! -f "$_LOG" ]; then
  echo "NO_LOG"
else
  bun -e "
    const lines = require('fs').readFileSync('$_LOG','utf-8').trim().split('\n').filter(Boolean);
    const byId = {};
    for (const l of lines) {
      try {
        const e = JSON.parse(l);
        if (!byId[e.question_id]) byId[e.question_id] = { count:0, skill:e.skill, summary:e.question_summary, followed:0, overridden:0 };
        byId[e.question_id].count++;
        if (e.followed_recommendation === true) byId[e.question_id].followed++;
        else if (e.followed_recommendation === false) byId[e.question_id].overridden++;
      } catch {}
    }
    const rows = Object.entries(byId).map(([id, v]) => ({id, ...v})).sort((a,b) => b.count - a.count);
    for (const r of rows.slice(0, 20)) {
      console.log(\`\${r.count}x  \${r.id}  (\${r.skill})  followed:\${r.followed} overridden:\${r.overridden}\`);
      console.log(\`     \${r.summary}\`);
    }
  "
fi
```

## Present The Results

If the command prints `NO_LOG`, tell the user: "No questions logged yet. As you
use gstack skills, gstack will log them here."

Otherwise, present the results in plain English with counts and follow-rate.
Highlight questions the user overrode frequently; those are candidates for a
`never-ask` preference.

After showing the results, offer: "Want to set a preference on any of these?
Say which question and how you'd like to treat it."

The final user-visible response must include the question IDs or summaries and
their counts/follow/override status. Do not end with a terse status-only message
that omits the log details.
