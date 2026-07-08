## Step 9: Commit & Output

**Empty check first:** Run `git status` (never use `-uall`). If no documentation files were
modified by any previous step, output "All documentation is up to date." and exit without
committing.

**Commit:**

1. Stage modified documentation files by name (never `git add -A` or `git add .`).
2. Create a single commit:

```bash
git commit -m "$(cat <<'EOF'
docs: update project documentation for vX.Y.Z.W

<use the co-author trailer printed by the skill loader>
EOF
)"
```

3. Push to the current branch:

```bash
git push
```

**PR/MR body update (idempotent, race-safe):**

1. Read the existing PR/MR body into a PID-unique tempfile (use the platform detected in Step 0):

**If GitHub:**
```bash
gh pr view --json body -q .body > /tmp/gstack-pr-body-$$.md
```

**If GitLab:**
```bash
glab mr view -F json 2>/dev/null | python3 -c "import sys,json; print(json.load(sys.stdin).get('description',''))" > /tmp/gstack-pr-body-$$.md
```

2. If the tempfile already contains a `## Documentation` section, replace that section with the
   updated content. If it does not contain one, append a `## Documentation` section at the end.

3. The Documentation section should include a **doc diff preview** - for each file modified,
   describe what specifically changed (e.g., "README.md: added /document-release to skills
   table, updated skill count from 9 to 10").

4. Write the updated body back:

**If GitHub:**
```bash
gh pr edit --body-file /tmp/gstack-pr-body-$$.md
```

**If GitLab:**
Read the contents of `/tmp/gstack-pr-body-$$.md` using the Read tool, then pass it to `glab mr update` using a heredoc to avoid shell metacharacter issues:
```bash
glab mr update -d "$(cat <<'MRBODY'
<paste the file contents here>
MRBODY
)"
```

5. Clean up the tempfile:

```bash
rm -f /tmp/gstack-pr-body-$$.md
```

6. If `gh pr view` / `glab mr view` fails (no PR/MR exists): skip with message "No PR/MR found - skipping body update."
7. If `gh pr edit` / `glab mr update` fails: warn "Could not update PR/MR body - documentation changes are in the
   commit." and continue.

**PR/MR title sync (idempotent, always-on):**

PR titles must always start with `v<VERSION>` - same rule as `/ship`. If Step 8 bumped VERSION after `/ship` had already created the PR, the title is now stale. This sub-step fixes it.

1. Read the current VERSION:

```bash
V=$(cat VERSION 2>/dev/null | tr -d '[:space:]')
```

If `VERSION` does not exist or is empty, skip this sub-step entirely.

2. Read the current PR/MR title:

**If GitHub:**
```bash
CURRENT_TITLE=$(gh pr view --json title -q .title 2>/dev/null || true)
```

**If GitLab:**
```bash
CURRENT_TITLE=$(glab mr view -F json 2>/dev/null | jq -r .title 2>/dev/null || true)
```

If `CURRENT_TITLE` is empty (no open PR/MR), skip with message "No PR/MR found - skipping title sync."

3. Compute the corrected title using the shared helper (single source of truth - same one `/ship` uses):

```bash
NEW_TITLE=$({{BIN_DIR}}/gstack-pr-title-rewrite.sh "$V" "$CURRENT_TITLE")
```

The helper handles three cases: title already correct (no-op), title has a different `v<X.Y.Z.W>` prefix (replace it), or title has no version prefix (prepend one).

4. If `NEW_TITLE` differs from `CURRENT_TITLE`, update it:

**If GitHub:**
```bash
gh pr edit --title "$NEW_TITLE"
```

**If GitLab:**
```bash
glab mr update -t "$NEW_TITLE"
```

5. If the edit command fails: warn "Could not update PR/MR title - documentation changes are still in the commit." and continue. Do not block on title sync failure.

**Structured doc health summary (final output):**

Output a scannable summary showing every documentation file's status:

```text
Documentation health:
  README.md       [status] ([details])
  ARCHITECTURE.md [status] ([details])
  CONTRIBUTING.md [status] ([details])
  CHANGELOG.md    [status] ([details])
  TODOS.md        [status] ([details])
  VERSION         [status] ([details])
```

Where status is one of:
- Updated - with description of what changed
- Current - no changes needed
- Voice polished - wording adjusted
- Not bumped - user chose to skip
- Already bumped - version was set by /ship
- Skipped - file does not exist
