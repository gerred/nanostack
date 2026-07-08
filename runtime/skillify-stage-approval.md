## Step 7 - Stage The Skill (D3 Atomic Write)

Use the helper at `browse/src/browser-skill-write.ts`. Construct an inline
TypeScript snippet, or shell out to a small Bun one-liner, that calls:

```ts
import { stageSkill } from '<gstack-install>/browse/src/browser-skill-write';

const stagedDir = stageSkill({
  name: '<name>',
  files: new Map([
    ['SKILL.md', skillMd],
    ['script.ts', scriptTs],
    ['script.test.ts', scriptTestTs],
    ['_lib/browse-client.ts', sdkContents],
    ['fixtures/<host>-<date>.html', fixtureHtml],
  ]),
});
console.log(stagedDir);
```

The `SKILL.md` content for `<name>` follows this frontmatter contract:

```yaml
---
name: <name>
description: <one-line, what data this returns>
host: <hostname>
trusted: false
source: agent
version: 1.0.0
args: []
triggers:
  - <phrase 1>
  - <phrase 2>
  - <phrase 3>
---

# <Name> scraper

<2-3 sentences on what the script does, what URL it hits, and what
shape of JSON it returns. NO conversation context. NO chat fragments.>

## Usage

`$B skill run <name>` returns `{ "items": [...], "count": N }`.
```

Capture `stagedDir`. You will pass it to `$B skill test`, then to `commitSkill`
or `discardStaged`.

## Step 8 - Run $B skill test Against The Staged Dir

```bash
$B skill test "<name>" --dir "<stagedDir>"
```

If `$B skill test` does not yet accept `--dir`, fall back to:

```bash
( cd "<stagedDir>" && bun test script.test.ts )
```

If the test fails:

1. Read the test output. If it is a fixable parser bug, rewrite `script.ts` and
   `script.test.ts` inside the staged dir and retry, at most twice. Show the diff
   to the user before each retry.
2. If still failing after two retries, or if the failure is environmental
   (SDK import, daemon connection), discard the staged dir:

```ts
import { discardStaged } from '<gstack-install>/browse/src/browser-skill-write';
discardStaged('<stagedDir>');
```

Report the failure, show the staged `script.ts` for reference, and stop. No
on-disk artifact.

## Step 9 - Approval Gate

Tests passed. Ask the user before committing:

```text
D<N> - Commit skill "<name>" at <resolved-tier-path>?
Project/branch/task: codified /scrape "<intent>" - tests pass against fixture.
ELI10: The script ran clean against the snapshot we captured. Saying yes
moves the staged folder into ~/.gstack/browser-skills/ where /scrape
will find it next time. Saying no removes the staged folder and nothing
lands on disk.
Stakes if we pick wrong: yes commits an artifact you have to manually rm
later if you regret it ($B skill rm <name> --global). No throws away
~30s of synthesis work.
Recommendation: A - tests passed, the script is self-contained, this is
the productivity payoff for the prototype.
Note: options differ in kind, not coverage - no completeness score.
A) Commit it (recommended)
B) Look at the script first (I'll print SKILL.md + script.ts and re-ask)
C) Discard - don't commit
```

If the user picks B, print staged `SKILL.md` and `script.ts` only, not fixture or
`_lib/`, then re-ask the same A/B/C question without B.

If the user already pre-approved commit in the current prompt, proceed directly
to Step 10 as option A. If they already pre-selected discard, proceed to Step 10
as option C. This is not AUTO_DECIDE; it is the user's explicit instruction for
this run.

## Step 10 - Commit Atomic Or Discard

If the user approved:

```ts
import { commitSkill } from '<gstack-install>/browse/src/browser-skill-write';
const dest = commitSkill({
  name: '<name>',
  tier: '<global|project>',
  stagedDir: '<stagedDir>',
});
console.log(`Committed: ${dest}`);
```

If `commitSkill` throws "already exists", report the tier-shadowing collision
and ask whether to pick a different name, `$B skill rm <name>` then retry, or
discard.

If the user rejected in Step 9:

```ts
import { discardStaged } from '<gstack-install>/browse/src/browser-skill-write';
discardStaged('<stagedDir>');
```

Report: "Discarded. No skill was written to disk."
