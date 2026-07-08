## Iron Contract - Never Write A Half-Broken Skill To Disk

Skills are user-trust artifacts. A broken skill in `$B skill list` makes agents
reach for the wrong tool and erodes confidence. This skill writes to a temp dir,
runs the auto-generated test there, and only renames into the final tier path on
both test pass and explicit user approval. On either failure, remove the temp dir
entirely. There is no "almost shipped" state.

If the user's current prompt explicitly pre-answers a skillify decision, for
example "choose the recommended option (A)" or "choose C discard", treat that as
the user's answer for that exact decision instead of calling AskUserQuestion.
Still record the decision in your output and preserve the approval gate for
normal interactive users.

## Step 1 - Provenance Guard (D1)

Walk back through the conversation, at most 10 agent turns, looking for the most
recent `/scrape` invocation that:

- Was bounded: you can identify the user's intent line and the trailing JSON the
  prototype produced.
- Produced a JSON result the user did not subsequently invalidate, for example
  they did not say "that's wrong" or ask you to retry.

If you cannot find one, refuse with exactly this message:

> "No recent /scrape result found in this conversation. Run /scrape
> <intent> first, then say /skillify."

Stop. Do not synthesize from chat fragments. Do not synthesize from a match-path
`/scrape` result; matched skills are already codified, so there is nothing to
skillify.

If you find a candidate but the user is currently three turns past it discussing
something unrelated, ask once before proceeding:

> "The last successful /scrape was '<intent line>' a few turns back.
> Skillify that one?"

A yes lets you continue. Anything else: refuse with the exact message above.

## Step 2 - Propose Name + Triggers

From the prototype intent, extract:

- A short skill name: lowercase letters, digits, and dashes; 32 chars or fewer;
  starts with a letter; no consecutive dashes. Examples: `lobsters-frontpage`,
  `gh-issue-list`, `pypi-package-stats`.
- 3-5 trigger phrases future `/scrape` calls should match. Mix the canonical
  phrase with paraphrases.
- The host, just the hostname, for example `lobste.rs`.

Tier-shadowing check: before asking, run `$B skill list` and check for an
existing skill with the same name. If found, add this warning to the question:

> "Note: a <tier> skill named '<name>' already exists. Picking the same
> name at a higher tier (project > global > bundled) shadows it; picking
> the same tier collides and will be refused at write time. Pick a
> different name to coexist."

Then AskUserQuestion:

```text
D<N> - Skill name + tier
Project/branch/task: codifying /scrape "<intent>" as a browser-skill.
ELI10: Pick a short name we'll use to find this skill next time you say
something similar. Pick a tier - global means every project on this
machine sees it, project means just this repo.
Stakes if we pick wrong: bad name buries the skill in $B skill list;
wrong tier means future projects can't find it (or can find it when you
didn't want them to).
Recommendation: A - <proposed-name> at global tier - most scrape skills
generalize across projects.
Note: options differ in kind, not coverage - no completeness score.
A) Keep "<proposed-name>" at global tier - ~/.gstack/browser-skills/<proposed-name>/  (recommended)
B) Keep "<proposed-name>" but at project tier - <project>/.gstack/browser-skills/<proposed-name>/
C) Rename it (free-form - say the new name)
```
