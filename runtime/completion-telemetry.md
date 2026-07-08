Completion / Learning / Telemetry guidance:
- End with **DONE**, **DONE_WITH_CONCERNS**, **BLOCKED**, or **NEEDS_CONTEXT** plus evidence. After 3 failed attempts, security-sensitive uncertainty, or unverifiable scope, include `STATUS`, `REASON`, `ATTEMPTED`, `RECOMMENDATION`.
- Operational Self-Improvement: log durable project quirks/command fixes saving 5+ minutes; skip obvious/one-time facts:
```bash
{{BIN_DIR}}/gstack-learnings-log '{"skill":"{{SKILL_NAME}}","type":"operational","key":"SHORT_KEY","insight":"DESCRIPTION","confidence":N,"source":"observed"}'
```
- Telemetry runs last; OUTCOME=success/error/abort/unknown; USED_BROWSE=true/false:
```bash
{{BIN_DIR}}/gstack-skill-complete -s "{{SKILL_NAME}}" -o "OUTCOME" -b "USED_BROWSE" 2>/dev/null || true
```
- Before ExitPlanMode, ensure `## GSTACK REVIEW REPORT`: if absent run `{{BIN_DIR}}/gstack-skill-guidance -x plan-file-review-report`; if unavailable append CEO/Codex/Eng/Design/DX rows with verdict "NO REVIEWS YET — run `/autoplan`". PLAN MODE EXCEPTION — plan-file write.
