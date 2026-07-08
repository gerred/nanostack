# Document Release Maintenance Pass

Use this workflow after per-file documentation updates and before finalization.
It preserves CHANGELOG content, cross-doc consistency, TODO hygiene, and VERSION
decision safety.

## Step 5: CHANGELOG Voice Polish

**CRITICAL: NEVER CLOBBER CHANGELOG ENTRIES.**

This step polishes voice. It does NOT rewrite, replace, or regenerate CHANGELOG
content.

A real incident occurred where an agent replaced existing CHANGELOG entries when
it should have preserved them. This skill must NEVER do that.

Rules:

1. Read the entire `CHANGELOG.md` first. Understand what is already there.
2. Only modify wording within existing entries. Never delete, reorder, or replace entries.
3. Never regenerate a CHANGELOG entry from scratch. The entry was written by
   `/ship` from the actual diff and commit history. It is the source of truth.
   You are polishing prose, not rewriting history.
4. If an entry looks wrong or incomplete, use AskUserQuestion. Do NOT silently fix it.
5. Use Edit tool with exact `old_string` matches. Never use Write to overwrite
   `CHANGELOG.md`.

If `CHANGELOG.md` was not modified in this branch, skip this step.

If `CHANGELOG.md` was modified in this branch, review the entry for voice:

- Sell test: would a user reading each bullet think "oh nice, I want to try that"?
  If not, rewrite the wording, not the content.
- Lead with what the user can now do, not implementation details.
- Prefer "You can now..." over "Refactored the...".
- Flag and rewrite any entry that reads like a commit message.
- Internal/contributor changes belong in a separate "### For contributors" subsection.
- Auto-fix minor voice adjustments. Use AskUserQuestion if a rewrite would alter meaning.

## Step 6: Cross-Doc Consistency & Discoverability Check

After auditing each file individually, do a cross-doc consistency pass:

1. Does the README feature/capability list match what CLAUDE.md or project instructions describe?
2. Does ARCHITECTURE's component list match CONTRIBUTING's project structure description?
3. Does CHANGELOG's latest version match the VERSION file?
4. Discoverability: is every documentation file reachable from README.md or
   CLAUDE.md? If ARCHITECTURE.md exists but neither README nor CLAUDE.md links
   to it, flag it. Every doc should be discoverable from one of the two entry
   point files.
5. Flag contradictions between documents. Auto-fix clear factual inconsistencies
   such as version mismatch. Use AskUserQuestion for narrative contradictions.

## Step 7: TODOS.md Cleanup

This is a second pass that complements `/ship` Step 5.5. Read
`review/TODOS-format.md`, if available, for the canonical TODO item format.

If `TODOS.md` does not exist, skip this step.

1. Completed items not yet marked: cross-reference the diff against open TODO
   items. If a TODO is clearly completed by the changes in this branch, move it
   to the Completed section with `**Completed:** vX.Y.Z.W (YYYY-MM-DD)`. Be
   conservative. Only mark items with clear evidence in the diff.
2. Items needing description updates: if a TODO references files or components
   that changed significantly, use AskUserQuestion to confirm whether the TODO
   should be updated, completed, or left as-is.
3. New deferred work: check the diff for `TODO`, `FIXME`, `HACK`, and `XXX`
   comments. For each one that represents meaningful deferred work, not a
   trivial inline note, use AskUserQuestion to ask whether it should be captured
   in `TODOS.md`.

## Step 8: VERSION Bump Question

**CRITICAL: NEVER BUMP VERSION WITHOUT ASKING.**

1. If `VERSION` does not exist, skip silently.

2. Check if `VERSION` was already modified on this branch:

```bash
git diff <base>...HEAD -- VERSION
```

3. If `VERSION` was NOT bumped, use AskUserQuestion:
   - RECOMMENDATION: Choose C (Skip) because docs-only changes rarely warrant a version bump.
   - A) Bump PATCH (X.Y.Z+1) if doc changes ship alongside code changes.
   - B) Bump MINOR (X.Y+1.0) if this is a significant standalone release.
   - C) Skip: no version bump needed.

4. If `VERSION` was already bumped, do NOT skip silently. Check whether the bump
   still covers the full scope of changes on this branch:
   - Read the CHANGELOG entry for the current VERSION. What features does it describe?
   - Read the full diff with `git diff <base>...HEAD --stat` and
     `git diff <base>...HEAD --name-only`.
   - Are there significant changes that are NOT mentioned in the CHANGELOG entry
     for the current version?
   - If the CHANGELOG entry covers everything, skip and output:
     `VERSION: Already bumped to vX.Y.Z, covers all changes.`
   - If there are significant uncovered changes, use AskUserQuestion explaining
     what the current version covers vs what is new:
     - RECOMMENDATION: Choose A because the new changes warrant their own version.
     - A) Bump to next patch (X.Y.Z+1) and give the new changes their own version.
     - B) Keep current version and add new changes to the existing CHANGELOG entry.
     - C) Skip: leave version as-is and handle later.

Key insight: a VERSION bump set for "feature A" should not silently absorb
"feature B" if feature B is substantial enough to deserve its own version entry.
