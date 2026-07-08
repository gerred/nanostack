# Ship Plan Verification

## Step 8.1: Plan Verification

Automatically verify the plan's testing/verification steps using `/qa-only`.

### 1. Check for verification section

Using the Step 8 plan file, look for `## Verification`, `## Test plan`, `## Testing`, `## How to test`, `## Manual testing`, or verification-flavored items: URLs, visual checks, interactions.
If no plan file was found in Step 8, skip. If no verification section is found, skip with "No verification steps found in plan - skipping auto-verification."

### 2. Check for running dev server

```bash
curl -s -o /dev/null -w '%{http_code}' http://localhost:3000 2>/dev/null || \
curl -s -o /dev/null -w '%{http_code}' http://localhost:8080 2>/dev/null || \
curl -s -o /dev/null -w '%{http_code}' http://localhost:5173 2>/dev/null || \
curl -s -o /dev/null -w '%{http_code}' http://localhost:4000 2>/dev/null || echo "NO_SERVER"
```

If NO_SERVER, skip with "No dev server detected - skipping plan verification. Run /qa separately after deploying."

### 3. Invoke /qa-only inline

```bash
cat ${CLAUDE_SKILL_DIR}/../qa-only/SKILL.md
```

If unreadable, skip with "Could not load /qa-only - skipping plan verification."
Follow /qa-only with these modifications: skip the preamble; use the plan's verification section as the primary test input; use the detected dev server URL as the base URL; skip the fix loop; cap scope at the plan's verification items.

### 4. Gate logic

- All verification items PASS: continue silently. "Plan verification: PASS."
- Any FAIL: use AskUserQuestion with screenshot evidence. RECOMMENDATION: A for broken functionality, B for cosmetic only.
- Options: A) Fix the failures before shipping (recommended for functional issues) B) Ship anyway - known issues (acceptable for cosmetic issues)
- No verification section / no server / unreadable skill: skip, non-blocking.

### 5. Include in PR body

Add `## Verification Results` to the Step 19 PR body. If verification ran, summarize N PASS, M FAIL, K SKIPPED. If skipped, include why: no plan, no server, or no verification section.
