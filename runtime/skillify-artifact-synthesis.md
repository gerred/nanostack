## Step 3 - Synthesize script.ts (D2)

Use only the final-attempt `$B` calls that produced the JSON the user accepted,
plus the user's intent string. Drop failed selector attempts, unrelated `$B`
commands from earlier turns, all conversation prose, summaries, and your own
reasoning.

The script imports the SDK from `./_lib/browse-client`, a sibling copy written
in Step 6, and exports a parser function so `script.test.ts` can exercise it
against the bundled fixture without spinning up the daemon.

Mirror `browser-skills/hackernews-frontpage/script.ts`:

```ts
import { browse } from './_lib/browse-client';

export interface Item { /* one row of the JSON output */ }
export interface Output { items: Item[]; count: number; }

const TARGET_URL = '<the URL the prototype used>';

export function parseFromHtml(html: string): Item[] {
  // Pure function: HTML in, parsed Item[] out. No $B calls.
}

if (import.meta.main) { await main(); }

async function main(): Promise<void> {
  await browse.goto(TARGET_URL);
  const html = await browse.html();
  const items = parseFromHtml(html);
  const output: Output = { items, count: items.length };
  process.stdout.write(JSON.stringify(output) + '\n');
}
```

The parser must be pure. If the prototype used multiple `$B` calls, for example
`goto` plus a click plus `html`, keep those calls in `main()` but extract parsing
into pure helpers. Step 5 fixture-replay tests only exercise the pure parts.

## Step 4 - Capture The Fixture

```bash
$B goto "<TARGET_URL>"
$B html > /tmp/skillify-fixture-$$.html
```

The fixture filename inside the staged dir is
`fixtures/<host-with-dashes>-<YYYY-MM-DD>.html`, where the date is today.
Read the file you wrote, store its contents in a variable, and use it when
staging in Step 7.

## Step 5 - Write script.test.ts

Mirror `browser-skills/hackernews-frontpage/script.test.ts`. The test must
include at least one two-star assertion: parsed output has the expected shape
and non-empty key fields. Smoke tests that only check `parseFromHtml` does not
throw are insufficient.

```ts
import { describe, it, expect } from 'bun:test';
import * as fs from 'fs';
import * as path from 'path';
import { parseFromHtml } from './script';

describe('<name> parser', () => {
  const fixturePath = path.join(import.meta.dir, 'fixtures', '<host>-<date>.html');
  const html = fs.readFileSync(fixturePath, 'utf-8');
  const items = parseFromHtml(html);

  it('returns at least one item from the bundled fixture', () => {
    expect(items.length).toBeGreaterThan(0);
  });

  it('every item has the required shape', () => {
    for (const item of items) {
      expect(typeof item.<keyfield>).toBe('<keytype>');
    }
  });
});
```

## Step 6 - Resolve The Canonical SDK Path + Read It

The canonical SDK lives at `<gstack-install>/browse/src/browse-client.ts`.
Resolve the gstack install dir using these signals, in order:

1. The bundled `hackernews-frontpage` skill. Look at its tier path from
   `$B skill list`; the skill dir is
   `<gstack-install>/browser-skills/hackernews-frontpage/`, so the install dir
   is two `dirname` calls above its `_lib/browse-client.ts`.
2. The active gstack skills install at `~/.claude/skills/gstack/`. Read the
   symlink target if it is a symlink, otherwise use the path directly.

Example, run as Bun rather than bash to avoid shell-redirect parsing issues:

```ts
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

function resolveSdkPath(): string {
  const candidates = [
    path.join(os.homedir(), '.claude', 'skills', 'gstack', 'browse', 'src', 'browse-client.ts'),
  ];
  for (const c of candidates) {
    try {
      const real = fs.realpathSync(c);
      if (fs.existsSync(real)) return real;
    } catch {}
  }
  throw new Error('Could not resolve canonical browse-client.ts');
}

const sdkContents = fs.readFileSync(resolveSdkPath(), 'utf-8');
```

Read the SDK contents into a variable. The staging step writes it as
`_lib/browse-client.ts` byte-identical to the canonical. Each skill is fully
self-contained, with no version drift.
