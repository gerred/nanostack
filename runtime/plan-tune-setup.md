# Plan Tune Setup Flow

Use only when Step 0 routes to first-time setup (`question_tuning` is false).

1. Read state:
   ```bash
   _QT=$({{BIN_DIR}}/gstack-config get question_tuning 2>/dev/null || echo "false")
   echo "QUESTION_TUNING: $_QT"
   ```
2. If false, AskUserQuestion: `Question tuning is off. gstack can learn which prompts you find valuable vs noisy, so over time it stops asking questions you've already answered the same way. Setup takes about 2 minutes. v1 is observational: gstack tracks preferences and shows a profile, but does not silently change skill behavior yet.`
   Options: A) Enable + set up (recommended, ~2 min) / B) Enable but skip setup (I'll fill it in later) / C) Cancel - I'm not ready. Recommendation: A. Completeness: 9/10.
3. For A or B, run `{{BIN_DIR}}/gstack-config set question_tuning true`. For C, stop.
4. For A, ask five separate AskUserQuestion calls, mapping A/B/C to `0.25/0.5/0.85`:
   - `scope_appetite`: "When you're planning a feature, do you lean toward shipping the smallest useful version fast, or building the complete, edge-case-covered version?" Options: Ship small / Balanced / Boil the ocean.
   - `risk_tolerance`: "Would you rather move fast and fix bugs later, or check things carefully before acting?" Options: Check carefully / Balanced / Move fast.
   - `detail_preference`: "Do you want terse, 'just do it' answers or verbose explanations with tradeoffs and reasoning?" Options: Terse / Balanced / Verbose with reasoning.
   - `autonomy`: "Do you want to be consulted on every significant decision, or delegate and let the agent pick for you?" Options: Consult me / Balanced / Delegate.
   - `architecture_care`: "When there's a tradeoff between 'ship now' and 'get the design right', which side do you usually fall on?" Options: Ship now / Balanced / Get the design right.
5. Save A's values under `declared.{dimension}` in `developer-profile.json`: first run `{{BIN_DIR}}/gstack-developer-profile --read >/dev/null`, then `eval "$({{BIN_DIR}}/gstack-paths)"`, set `_PROFILE="$GSTACK_STATE_ROOT/developer-profile.json"`, update JSON atomically with a temp file + rename, and set `declared_at = new Date().toISOString()`.
6. Say: `Profile set. Question tuning is now on. Use /plan-tune again any time to inspect, adjust, or turn it off.` Then show the profile inline using the Inspect profile flow.
