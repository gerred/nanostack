# Health Workflow, Scoring, Reporting, And Trends

Use this full workflow for `/health`.

## Step 1: Detect Health Stack

Read `CLAUDE.md`. If `## Health Stack` exists, parse those commands and skip
auto-detection. Otherwise detect available tools:

```bash
[ -f tsconfig.json ] && echo "TYPECHECK: tsc --noEmit"
[ -f biome.json ] || [ -f biome.jsonc ] && echo "LINT: biome check ."
setopt +o nomatch 2>/dev/null || true
ls eslint.config.* .eslintrc.* .eslintrc 2>/dev/null | head -1 | xargs -I{} echo "LINT: eslint ."
[ -f .pylintrc ] || [ -f pyproject.toml ] && grep -q "pylint\|ruff" pyproject.toml 2>/dev/null && echo "LINT: ruff check ."
[ -f package.json ] && grep -q '"test"' package.json 2>/dev/null && echo "TEST: $(node -e "console.log(JSON.parse(require('fs').readFileSync('package.json','utf8')).scripts.test)" 2>/dev/null)"
[ -f pyproject.toml ] && grep -q "pytest" pyproject.toml 2>/dev/null && echo "TEST: pytest"
[ -f Cargo.toml ] && echo "TEST: cargo test"
[ -f go.mod ] && echo "TEST: go test ./..."
command -v knip >/dev/null 2>&1 && echo "DEADCODE: knip"
[ -f package.json ] && grep -q '"knip"' package.json 2>/dev/null && echo "DEADCODE: npx knip"
command -v shellcheck >/dev/null 2>&1 && ls *.sh scripts/*.sh bin/*.sh 2>/dev/null | head -1 | xargs -I{} echo "SHELL: shellcheck"
if command -v gbrain >/dev/null 2>&1 && [ -f "$HOME/.gbrain/config.json" ]; then
  echo "GBRAIN: gbrain doctor --json (wrapped in timeout 5s)"
fi
```

Use Glob `**/*.sh` to find repo shell scripts.

Present detected tools via AskUserQuestion with:
- A) Looks right -- persist to `CLAUDE.md` and continue
- B) I need to adjust some tools
- C) Skip persistence -- just run these

If A or B after adjustments, append or update:

```markdown
## Health Stack

- typecheck: tsc --noEmit
- lint: biome check .
- test: bun test
- deadcode: knip
- shell: shellcheck *.sh scripts/*.sh
```

## Step 2: Run Tools

Run each detected tool sequentially. Record command, exit code, duration,
status/skipped reason, and stdout/stderr tail. Do not parallelize; tools may
share resources or lock files. Missing tools are `SKIPPED`, not failed.

```bash
START=$(date +%s)
tsc --noEmit 2>&1 | tail -50
EXIT_CODE=$?
END=$(date +%s)
echo "TOOL:typecheck EXIT:$EXIT_CODE DURATION:$((END-START))s"
```

## Step 3: Score Categories

## Score Categories

Score each available category 0-10. Skipped tools, including missing gbrain, are `null`; redistribute their weight proportionally across non-skipped categories.

| Category | Weight | 10 | 7 | 4 | 0 |
| --- | --- | --- | --- | --- | --- |
| Type check | 22% | exit 0 | <10 `error TS` | <50 errors | >=50 errors |
| Lint | 18% | exit 0 | <5 warnings/errors | <20 | >=20 |
| Tests | 28% | all pass | >95% pass | >80% pass or nonzero without counts | <=80% pass |
| Dead code | 13% | exit 0 | <5 unused exports/files/deps | <20 unused | >=20 unused |
| Shell lint | 9% | exit 0 | <5 findings | >=5 findings | N/A skip |
| GBrain | 10% | doctor=ok, queue<10, pushed<24h | warnings OR queue<100 OR pushed<72h | broken OR queue>=100 OR pushed>=72h | N/A skip |

Parsing rules:
- `tsc`: count `error TS`.
- biome/eslint/ruff: parse summary if present, otherwise count error/warning patterns.
- tests: parse pass/fail counts if available; otherwise exit 0 = 10, nonzero = 4.
- knip: count unused exports, files, dependencies.
- shellcheck: count distinct `In ... line` findings.
- gbrain: wrap doctor in `timeout 5s`; timeout or broken doctor scores 0.

GBrain score: `0.5*doctor + 0.3*queue + 0.2*push`. If artifacts sync is off, score doctor only. Queue is lines in `~/.gstack/.brain-queue.jsonl`; push freshness is mtime of `~/.gstack/.brain-last-push`.

Composite:

```text
composite = sum(category_score * effective_weight)
```

## Dashboard Output

Present this table shape:

```text
CODE HEALTH DASHBOARD
=====================

Project: <project name>
Branch:  <current branch>
Date:    <today>

Category      Tool              Score   Status      Duration   Details
----------    ----------------  -----   --------    --------   -------
Type check    tsc --noEmit      10/10   CLEAN       3s         0 errors
Lint          biome check .      8/10   WARNING     2s         3 warnings
Tests         bun test          10/10   CLEAN       12s        47/47 passed
Dead code     knip               7/10   WARNING     5s         4 unused exports
Shell lint    shellcheck        10/10   CLEAN       1s         0 issues
GBrain        gbrain doctor     10/10   CLEAN       <1s        doctor=ok, queue=3, pushed 2h ago

COMPOSITE SCORE: 9.1 / 10
Duration: 23s total
```

Status labels: 10 `CLEAN`; 7-9 `WARNING`; 4-6 `NEEDS WORK`; 0-3 `CRITICAL`.

For categories below 7, include the relevant raw tail output so the user can act without rerunning. Do not fix anything.

## Persist History

```bash
eval "$({{BIN_DIR}}/gstack-slug 2>/dev/null)" && mkdir -p ~/.gstack/projects/$SLUG
```

Append to `~/.gstack/projects/$SLUG/health-history.jsonl`:

```json
{"ts":"<iso8601>","branch":"<branch>","score":9.1,"typecheck":10,"lint":8,"test":10,"deadcode":7,"shell":10,"gbrain":10,"duration_s":23}
```

Skipped categories are `null`. Older rows without `gbrain` count as `null`.

## Trends And Recommendations

Read up to the last 10 history rows:

```bash
eval "$({{BIN_DIR}}/gstack-slug 2>/dev/null)" && mkdir -p ~/.gstack/projects/$SLUG
tail -10 ~/.gstack/projects/$SLUG/health-history.jsonl 2>/dev/null || echo "NO_HISTORY"
```

If no prior entries exist: say `First health check -- no trend data yet. Run /health again after making changes to track progress.`

If history exists, show the last 5 rows in a `HEALTH TREND` table with date, branch, score, TC, lint, test, dead, shell, gbrain. State improving/declining/flat and the score delta from the previous run.

If score declined, list each declining category, old score -> new score, delta, and the concrete new errors/warnings from the current tool output.

Always show recommendations for categories below 10 under `RECOMMENDATIONS (by impact)`, sorted by `effective_weight * (10 - score)`. Use `[HIGH]`, `[MED]`, `[LOW]`, name the category, cite the specific issue count, and include the command the user should run.

## Rules

- Wrap project tools; never replace tool output with your own analysis.
- Read-only: never fix issues.
- Respect `## Health Stack` commands from CLAUDE.md exactly.
- Skipped is not failed.
- Show raw output for failures.
- Be honest: passing tests do not offset 100 type errors enough to call the codebase healthy.
