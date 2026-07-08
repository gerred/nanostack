Before classifying findings, check if any were previously skipped by the user in a prior review on this branch.

```bash
{{BIN_DIR}}/gstack-review-read
```

Parse the output: only lines before `---CONFIG---` are JSONL entries. The output also contains `---CONFIG---` and `---HEAD---` footer sections that are not JSONL, so ignore those.

For each JSONL entry that has a `findings` array:
1. Collect all fingerprints where `action: "skipped"`.
2. Note the `commit` field from that entry.

If skipped fingerprints exist, get the list of files changed since that review:

```bash
git diff --name-only <prior-review-commit> HEAD
```

For each current finding from the checklist pass in Step 9 and specialist review in Step 9.1-Step 9.2, check:
- Does its fingerprint match a previously skipped finding?
- Is the finding's file path NOT in the changed-files set?

If both conditions are true, suppress the finding. It was intentionally skipped and the relevant code has not changed.

Print:

```text
Suppressed N findings from prior reviews (previously skipped by user)
```

Only suppress `skipped` findings. Never suppress `fixed` or `auto-fixed` findings because those might regress and must be re-checked.

If no prior reviews exist or none have a `findings` array, skip this step silently.

Output a summary header:

```text
Pre-Landing Review: N issues (X critical, Y informational)
```
