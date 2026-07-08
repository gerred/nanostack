## Step 13: CHANGELOG (auto-generate)

1. Read `CHANGELOG.md` header/format.

2. **First, enumerate every commit on the branch:**
   ```bash
   git log <base>..HEAD --oneline
   ```
   Copy/count the full list as the checklist.

3. **Read the full diff:**
   ```bash
   git diff <base>...HEAD
   ```

4. **Group commits by theme:** New features/capabilities, Performance improvements, Bug fixes, Dead code removal/cleanup, Infrastructure/tooling/tests, Refactoring.

5. **Write one CHANGELOG entry** covering ALL groups:
   - Replace partial branch entries with one unified version entry
   - Use applicable Keep a Changelog sections: `### Added`, `### Changed`, `### Fixed`, `### Removed`
   - Insert after file header line 5 as `## [X.Y.Z.W] - YYYY-MM-DD`
   - **Voice:** Lead with what the user can now **do** that they couldn't before. Use plain language, not implementation details. Never mention TODOS.md, internal tracking, or contributor details.

6. **Cross-check:** Every commit must map to at least one bullet point. If missing, add it. N commits across K themes must reflect all K themes.

**Do NOT ask the user to describe changes.** Infer from the diff and commit history.
