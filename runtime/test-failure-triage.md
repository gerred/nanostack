## Test Failure Ownership Triage

When tests fail during /ship, do not stop immediately. First classify ownership.

### Step T1: Classify each failure

1. List branch changes:
   ```bash
   git diff origin/<base>...HEAD --name-only
   ```
   If there is no remote, use `git diff <base>...HEAD --name-only`.
2. For each failure, classify:
   - In-branch: the failing test changed on this branch, the output names code changed on this branch, or the failure traces to the branch diff.
   - Likely pre-existing: neither the test nor covered code changed on this branch, and the failure is unrelated to branch changes.
   - Ambiguous: default to in-branch. Only call something pre-existing when evidence is strong.

This is a judgment call; there is no dependency graph.

### Step T2: Handle in-branch failures

STOP. Show the failing tests and do not proceed. The developer must fix branch-caused failures before shipping.

### Step T3: Handle pre-existing failures

Check `REPO_MODE` from the preamble.

solo repo: use AskUserQuestion with the failures listed by file/line and brief error.
Recommendation: choose A, fix now while context is fresh. Completeness: 9/10.
- A) Investigate and fix now - Completeness: 10/10
- B) Add as P0 TODO - Completeness: 7/10
- C) Skip, ship anyway - Completeness: 3/10

collaborative or unknown repo: use AskUserQuestion with the failures listed.
Recommendation: choose B, assign the likely owner. Completeness: 9/10.
- A) Investigate and fix now anyway - Completeness: 10/10
- B) Blame + assign GitHub issue - Completeness: 9/10
- C) Add as P0 TODO - Completeness: 7/10
- D) Skip, ship anyway - Completeness: 3/10

### Step T4: Execute the chosen action

Investigate and fix now:
- Switch to /investigate behavior: root cause first, then minimal fix.
- Fix the pre-existing failure.
- Commit separately from branch changes: `git commit -m "fix: pre-existing test failure in <test-file>"`.
- Continue /ship.

Add as P0 TODO:
- If `TODOS.md` exists, add an entry using `review/TODOS-format.md` or `.claude/skills/review/TODOS-format.md`.
- If missing, create `TODOS.md` with the standard header and add the entry.
- Include title, error output, branch where noticed, and priority P0.
- Continue /ship and treat the pre-existing failure as non-blocking.

Blame + assign issue:
- Check both the failing test and covered production code:
  ```bash
  git log --format="%an (%ae)" -1 -- <failing-test-file>
  git log --format="%an (%ae)" -1 -- <source-file-under-test>
  ```
- Prefer the production-code author when authors differ.
- Create a GitHub issue with `gh issue create --title "Pre-existing test failure: <test-name>" --body "<error, author, branch, date>" --assignee "<github-username>"`.
- For GitLab, use `glab issue create -t ... -d ... -a ...`.
- If assignment fails or no CLI exists, create or report the issue without assignee and name the likely owner.
- Continue /ship.

Skip:
- Continue /ship.
- Note: `Pre-existing test failure skipped: <test-name>`.
