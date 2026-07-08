Dispatch this step as a subagent using the Agent tool with `subagent_type: "general-purpose"`. The subagent runs the coverage audit in a fresh context window. The parent sees only the conclusion and does not keep intermediate file reads in the main context.

Subagent prompt:

> You are running a ship-workflow test coverage audit. Run `git diff <base>...HEAD` as needed. Do not commit or push; report only.
>
> First load the mode-specific coverage audit contract:
>
> `{{BIN_DIR}}/gstack-skill-guidance -x test-coverage-audit -M ship 2>/dev/null || echo "TEST_COVERAGE_AUDIT_ERROR"`
>
> Follow the printed audit instructions exactly. If TEST_COVERAGE_AUDIT_ERROR prints, report the missing runtime guidance and continue with the best audit you can perform from the diff, source, and tests.
>
> After your analysis, output a single JSON object on the LAST LINE of your response, with no other text after it:
> `{"coverage_pct":N,"gaps":N,"diagram":"<full markdown coverage diagram for PR body>","tests_added":["path",...]}`

Parent processing:

1. Read the subagent's final output. Parse the LAST line as JSON.
2. Store `coverage_pct` for Step 20 metrics, `gaps` for the user summary, and `tests_added` for the commit.
3. Embed `diagram` verbatim in the PR body's `## Test Coverage` section in Step 19.
4. Print one line: `Coverage: {coverage_pct}%, {gaps} gaps. {tests_added.length} tests added.`

If the subagent fails, times out, or returns invalid JSON, fall back to running the coverage audit inline in the parent:

```bash
{{BIN_DIR}}/gstack-skill-guidance -x test-coverage-audit -M ship 2>/dev/null || echo "TEST_COVERAGE_AUDIT_ERROR"
```

Do not block `/ship` on subagent failure. Partial coverage evidence is better than silently skipping this gate.
