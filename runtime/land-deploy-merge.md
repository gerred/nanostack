## Step 4: Merge the PR

Record start timestamp and merge path (`auto` vs `direct`) for the deploy report.

Try auto-merge first:
```bash
gh pr merge --auto --delete-branch
```
If it succeeds, set `MERGE_PATH=auto`; this respects repo merge settings and merge queues.

If auto-merge is unavailable, merge directly:
```bash
gh pr merge --squash --delete-branch
```
If direct merge succeeds, set `MERGE_PATH=direct` and say: "PR merged successfully. The branch has been cleaned up."

If merge fails with a permission error: **STOP**. "I don't have permission to merge this PR. You'll need a maintainer to merge it, or check your repo's branch protection rules."

### 4a: Merge queue detection and messaging

If `MERGE_PATH=auto` and the PR state does not immediately become `MERGED`, the PR is in a **merge queue**. Say:

"Your repo uses a merge queue - that means GitHub will run CI one more time on the final merge commit before it actually merges. This is a good thing (it catches last-minute conflicts), but it means we wait. I'll keep checking until it goes through."

Poll for actual merge:
```bash
gh pr view --json state -q .state
```
Poll every 30 seconds, up to 30 minutes. Every 2 minutes say: "Still in the merge queue... ({X}m so far)"

If state becomes `MERGED`, capture the merge commit SHA and say: "Merge queue finished - PR is merged. Took {duration}."

If state returns to `OPEN`: **STOP**. "The PR was removed from the merge queue - this usually means a CI check failed on the merge commit, or another PR in the queue caused a conflict. Check the GitHub merge queue page to see what happened."

If timeout: **STOP**. "The merge queue has been processing for 30 minutes. Something might be stuck - check the GitHub Actions tab and the merge queue page."

### 4b: CI auto-deploy detection

After merge, check for a deploy workflow triggered by the merge:
```bash
gh run list --branch <base> --limit 5 --json name,status,workflowName,headSha
```
Look for runs matching the merge commit SHA.

If found: "PR merged. I can see a deploy workflow ('{workflow-name}') kicked off automatically. I'll monitor it and let you know when it's done."

If none is found: "PR merged. I don't see a deploy workflow - your project might deploy a different way, or it might be a library/CLI that doesn't have a deploy step. I'll figure out the right verification in the next step."

If `MERGE_PATH=auto`, the repo uses merge queues, and a deploy workflow exists: "PR made it through the merge queue and the deploy workflow is running. Monitoring it now."

Record merge timestamp, duration, and merge path for the deploy report.
