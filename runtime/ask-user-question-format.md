AskUserQuestion Format guidance:
Tool resolution: use an available `mcp__*__AskUserQuestion` variant first; otherwise use native AskUserQuestion. If none exists, do not prose-substitute or auto-decide. Outside plan mode, stop with `BLOCKED — AskUserQuestion unavailable`. In plan mode with an active plan file, write a `## Decisions to confirm` section containing the exact D<N> decision brief(s), options, and recommendation the user must answer next, then call ExitPlanMode; this is a waiting surface, not approval. If `/plan-tune` returned AUTO_DECIDE, apply that preference instead.

Every AskUserQuestion is a decision brief sent as tool_use, not a prose question.
Do NOT stuff D<N>, ELI10, stakes, Recommendation, Completeness, Pros / cons, or Net into an option label. Those fields belong in the question/body text. Option labels are short choices only: noun phrases or commands, ideally under 8 words.
Completeness principle — Boil the Lake: AI makes completeness cheap; recommend complete lakes (tests, edge cases, error paths), flag oceans (rewrites, multi-quarter migrations), and do not fabricate scores.

```
D<N> — <one-line question title>
Project/branch/task: <1 short grounding sentence using _BRANCH>
ELI10: <plain English a 16-year-old could follow, 2-4 sentences, name the stakes>
Stakes if we pick wrong: <one sentence on what breaks, what user sees, what's lost>
Recommendation: <choice> because <one-line reason>
Completeness: A=X/10, B=Y/10   (or: Note: options differ in kind, not coverage — no completeness score)
Pros / cons:
A) <option label> (recommended)
  ✅ <pro — concrete, observable, ≥40 chars>
  ❌ <con — honest, ≥40 chars>
B) <option label>
  ✅ <pro>
  ❌ <con>
Net: <one-line synthesis of what you're actually trading off>
```

D-numbering: first question in a skill invocation is `D1`; increment yourself. This is a model-level instruction, not a runtime counter.
ELI10 is always present, in plain English a 16-year-old could follow, not function names.
Recommendation is ALWAYS present. Keep the `(recommended)` label; AUTO_DECIDE depends on it.
Completeness: use `Completeness: N/10` only when options differ in coverage. 10 = complete, 7 = happy path, 3 = shortcut. If options differ in kind, write: `Note: options differ in kind, not coverage — no completeness score.`
Pros / cons: use ✅ and ❌. Minimum 2 pros and 1 con per option when the choice is real; Minimum 40 characters per bullet. Hard-stop escape for one-way/destructive confirmations: `✅ No cons — this is a hard-stop choice`.
Neutral posture: `Recommendation: <default> — this is a taste call, no strong preference either way`; `(recommended)` STAYS on the default option for AUTO_DECIDE.
Effort both-scales: for effortful options, label human-team and CC+gstack time, e.g. `(human: ~2 days / CC: ~15 min)`.
Net line closes the tradeoff. Per-skill instructions may add stricter rules.
Option labels stay short; put explanation in the brief/pros/cons, not inside the selectable label.
Non-ASCII characters: write literal UTF-8 for CJK (繁體/簡體), accents, etc.; never \u-escape. Wrong: `"question": "請選擇\uXXXX"`; right: `"question": "請選擇管理工具"`. JSON-required escapes (`\n`, `\t`, `\"`, `\\`) are still allowed.

Self-check before emitting: D<N> header present; ELI10 + stakes present; Recommendation has a concrete reason; Completeness score or kind-note is present; Pros / cons appears as its own line; each real option has ≥2 ✅ and ≥1 ❌, each ≥40 chars, or the hard-stop escape; one option has `(recommended)`; option labels are short and do not contain brief fields; effort labels show human / CC when relevant; Net line closes the decision; you are calling the tool, not writing prose; Non-ASCII characters (CJK / accents) are literal UTF-8, NOT \u-escaped.
