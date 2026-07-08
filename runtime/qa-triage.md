## QA Triage And Output Structure

Use this immediately after Phases 1-6 baseline testing and before Phase 8 fixes.

### Output Structure

```text
.gstack/qa-reports/
├── qa-report-{domain}-{YYYY-MM-DD}.md
├── screenshots/
│   ├── initial.png
│   ├── issue-001-step-1.png
│   ├── issue-001-result.png
│   ├── issue-001-before.png
│   ├── issue-001-after.png
│   └── ...
└── baseline.json
```

Report filenames use the domain and date, for example:
`qa-report-myapp-com-2026-03-12.md`.

### Phase 7: Triage

Sort all discovered issues by severity, then decide what to fix based on the
selected tier:

- **Quick:** Fix critical + high only. Mark medium/low as deferred.
- **Standard:** Fix critical + high + medium. Mark low as deferred.
- **Exhaustive:** Fix all, including cosmetic/low severity.

Mark issues that cannot be fixed from source code, such as third-party widget
bugs or infrastructure issues, as deferred regardless of tier.

### Refresh Learnings For The Buggy Component Or Page

The top-of-skill learnings pull is broad. Before the fix loop, re-pull learnings
keyed to the component or page where the bug lives so prior same-shape fixes can
surface.

Pick one keyword that names the buggy component or page. It must be a noun: the
failing component name, route base, or feature noun. It must be alphanumeric or
hyphen only; no quotes, slashes, dots, colons, whitespace, or shell metacharacters.

Good qa-specific keywords: `checkout-button`, `signup-form`, `payment`.
Bad: `tests are failing`, `<failing-test>`, `app/views/_checkout.html.erb`.

```bash
{{BIN_DIR}}/gstack-learnings-search --query "<your-keyword>" --limit 5 2>/dev/null || true
```

If learnings come back, name which one applies to the upcoming fix in one sentence.
If none come back, continue without reference.
