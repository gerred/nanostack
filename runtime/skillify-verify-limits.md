## Step 11 - Confirm + Verify

After a successful commit, run one verification:

```bash
$B skill list | grep <name>
$B skill run <name>
```

The run should match the JSON the prototype produced. If the post-commit run
does not match, synthesis drifted. Surface this to the user; they may want to
`$B skill rm <name>` and retry. Do not silently roll back because the user
deserves to see the discrepancy.

End the skill with one line:

> "Skill '<name>' committed at <tier>. Future /scrape calls matching
> '<canonical-trigger>' will run in ~200ms."

## Limits - Be Honest

- Bun runtime required. The codified skill runs as a Bun process
  (`bun run script.ts`). For now, the skill works on any machine that has gstack
  installed, which means it has Bun.
- Fixture-replay tests are point-in-time. When the target site rotates HTML, the
  fixture goes stale and the test passes against an outdated snapshot. Future
  work will add fixture-staleness detection.
- Synthesis is best-effort. You are writing a script from your own conversation
  memory. If the prototype was complex, such as multi-page, JS hydration, or lazy
  load, the codified script may need a hand-edit before it is reliable. The
  post-commit verify step catches obvious drift.
- Single-target only. One `$B goto` URL per skill. Multi-page crawls are out of
  scope; write a separate skill per target or parameterize via `args:` if the URL
  pattern is regular.

## What This Skill Does Not Do

- Codify match-path `/scrape` results; matched skills are already codified.
- Codify mutating flows; those are `/automate`'s job.
- Run skills; that is `$B skill run`. Codified skills are run via `/scrape`'s
  match path or directly.
- Edit existing skills; `$EDITOR` plus the skill dir is the surface, and
  `$B skill show <name>` finds the path.
- Tombstone or remove skills; use `$B skill rm`.
