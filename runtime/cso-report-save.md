# CSO Report And Save Workflow

### Phase 13: Findings Report + Trend Tracking + Remediation

Every finding MUST include a concrete exploit scenario: a step-by-step attack path
an attacker would follow. "This pattern is insecure" is not a finding.

Report a findings table with these columns:

```text
SECURITY FINDINGS
# | Sev | Conf | Status | Category | Finding | Phase | File:Line
```

Use severities `CRITICAL`, `HIGH`, and `MEDIUM`. Use statuses `VERIFIED`,
`UNVERIFIED`, and `TENTATIVE`.

## Confidence Calibration

Every finding MUST include a confidence score from 1-10:

| Score | Meaning | Display rule |
|-------|---------|--------------|
| 9-10 | Verified by reading specific code; concrete bug or exploit demonstrated. | Show normally |
| 7-8 | High confidence pattern match; very likely correct. | Show normally |
| 5-6 | Moderate; could be a false positive. | Show with caveat |
| 3-4 | Low confidence; suspicious but may be fine. | Suppress from main report; appendix only |
| 1-2 | Speculation. | Only report if severity would be P0 |

Daily mode keeps the Phase 12 8/10 display gate. Comprehensive mode keeps the
Phase 12 2/10 display gate and marks lower-confidence findings as `TENTATIVE`.

For each finding, include:

```text
## Finding N: [Title] - [File:Line]

* Severity: CRITICAL | HIGH | MEDIUM
* Confidence: N/10
* Status: VERIFIED | UNVERIFIED | TENTATIVE
* Phase: N - [Phase Name]
* Category: Secrets | Supply Chain | CI/CD | Infrastructure | Integrations | LLM Security | Skill Supply Chain | OWASP A01-A10
* Description: [what is wrong]
* Exploit scenario: [step-by-step attack path]
* Impact: [what an attacker gains]
* Recommendation: [specific fix with example]
```

When a leaked secret is found, include an incident response playbook:

1. Revoke the credential immediately.
2. Rotate by generating a new credential.
3. Scrub history with `git filter-repo` or BFG Repo-Cleaner.
4. Force-push the cleaned history.
5. Audit the exposure window: when committed, when removed, and whether the repo was public.
6. Check provider audit logs for abuse.

If prior reports exist in `.gstack/security-reports/`, show trend tracking:

```text
SECURITY POSTURE TREND
Compared to last audit ({date}):
  Resolved:    N findings fixed since last audit
  Persistent:  N findings still open
  New:         N findings discovered this audit
  Trend:       IMPROVING | DEGRADING | STABLE
  Filter stats: N candidates -> M filtered (FP) -> K reported
```

Match findings across reports using `fingerprint = sha256(category + file +
normalized title)`.

Check for `.gitleaks.toml` or `.secretlintrc`. If neither exists, recommend adding
one. If `.gstack/` is not in `.gitignore`, note it as a finding because security
reports should stay local.

## Remediation Roadmap

For the top 5 findings, present the roadmap via AskUserQuestion:

1. Context: vulnerability, severity, and exploitation scenario.
2. Recommendation: choose the best path and explain why.
3. Options:
   - A) Fix now - specific code change and effort estimate.
   - B) Mitigate - workaround that reduces risk.
   - C) Accept risk - document why and set a review date.
   - D) Defer to TODOS.md with a security label.

### Phase 14: Save Report

Create the report directory:

```bash
mkdir -p .gstack/security-reports
```

Write findings to `.gstack/security-reports/{date}-{HHMMSS}.json`.

Required top-level JSON fields:

- `version`: `"2.0.0"`
- `date`: ISO-8601 datetime
- `mode`: `daily | comprehensive`
- `scope`: `full | infra | code | skills | supply-chain | owasp`
- `diff_mode`: boolean
- `phases_run`: array of phase numbers
- `attack_surface.code`: `public_endpoints`, `authenticated`, `admin`, `api`, `uploads`, `integrations`, `background_jobs`, `websockets`
- `attack_surface.infrastructure`: `ci_workflows`, `webhook_receivers`, `container_configs`, `iac_configs`, `deploy_targets`, `secret_management`
- `findings[]`: `id`, `severity`, `confidence`, `status`, `phase`, `phase_name`, `category`, `fingerprint`, `title`, `file`, `line`, `commit`, `description`, `exploit_scenario`, `impact`, `recommendation`, `playbook`, `verification`
- `supply_chain_summary`: `direct_deps`, `transitive_deps`, `critical_cves`, `high_cves`, `install_scripts`, `lockfile_present`, `lockfile_tracked`, `tools_skipped`
- `filter_stats`: `candidates_scanned`, `hard_exclusion_filtered`, `confidence_gate_filtered`, `verification_filtered`, `reported`
- `totals`: `critical`, `high`, `medium`, `tentative`
- `trend`: `prior_report_date`, `resolved`, `persistent`, `new`, `direction`
