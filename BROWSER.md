# Browser Reference

Compact reference for gstack's browser surface. The previous complete reference
is preserved byte-for-byte at `BROWSER.md.gz`; inspect it with:

```bash
gzip -cd BROWSER.md.gz
```

The command registry source of truth is `browse/src/commands.ts`. Generated
agent-facing instructions live in `browse/SKILL.md`.

## Quick Start

```bash
bun install
bun run build

B=./browse/dist/browse
$B goto https://news.ycombinator.com
$B snapshot -i
$B click @e30
$B text
$B screenshot /tmp/hn.png
```

The browser CLI talks to a persistent local Chromium daemon. Each git workspace
gets its own state file, port, cookies, logs, and idle-shutdown lifecycle.

## Modes

| Mode | Entry point | Use when |
|---|---|---|
| Headless | `$B <command>` | Fast QA, scraping, visual checks, and tests. |
| Headed | `$B connect` | Watch the agent work in a visible GStack Browser window. |
| Handoff | `$B handoff` / `$B resume` | Let the user take over and return control to the agent. |
| Pair-agent | `/pair-agent` or `$B pair-agent` | Let another agent drive a scoped browser session. |
| Browser-skills | `$B skill run <name>` | Reuse deterministic Playwright flows created by `/skillify`. |

## Command Surface

Selectors accept CSS selectors or refs from `snapshot`, such as `@e3` and
`@c1`. Commands that read page content wrap untrusted output with boundary
markers.

### Navigation

`goto`, `load-html`, `back`, `forward`, `reload`, `url`

### Reading

`text`, `html`, `links`, `forms`, `accessibility`, `media`, `data`

### Inspection

`js`, `eval`, `css`, `attrs`, `is`, `console`, `network`, `dialog`, `cookies`,
`storage`, `perf`, `inspect`, `ux-audit`, `cdp`

### Interaction

`click`, `fill`, `select`, `hover`, `type`, `press`, `scroll`, `wait`,
`upload`, `viewport`, `cookie`, `cookie-import`, `cookie-import-browser`,
`header`, `useragent`, `dialog-accept`, `dialog-dismiss`, `style`, `cleanup`

### Extraction

`download`, `scrape`, `archive`

### Visual

`screenshot`, `pdf`, `responsive`, `diff`, `prettyscreenshot`

### Tabs And Frames

`tabs`, `tab`, `tab-each`, `newtab`, `closetab`, `frame`

### Server And Session

`status`, `stop`, `restart`, `connect`, `disconnect`, `focus`, `state`,
`handoff`, `resume`, `watch`, `inbox`

### Meta

`snapshot`, `chain`, `domain-skill`, `skill`

## Important Contracts

- State files are project-local under `.gstack/`.
- Safe filesystem commands accept paths under the repo or `/tmp`; traversal is rejected.
- `snapshot` provides stable refs for subsequent commands.
- `load-html` is the safe local-HTML path; `goto file://` is scoped.
- Sensitive values are redacted in storage, cookies, headers, and typed text.
- Browser-skills are resolved project > global > bundled and run with scoped tokens.
- CDP access is deny-default through `browse/src/cdp-allowlist.ts`.

## Source Map

| Area | File |
|---|---|
| Command registry | `browse/src/commands.ts` |
| Daemon dispatch | `browse/src/server.ts` |
| Browser lifecycle | `browse/src/browser-manager.ts` |
| Write commands | `browse/src/write-commands.ts` |
| Meta commands | `browse/src/meta-commands.ts` |
| Security classifier | `browse/src/security.ts`, `browse/src/security-classifier.ts` |
| Browser-skill runtime | `browse/src/browser-skill-runtime.ts` |
| Sidebar extension | `extension/` |
| E2E command tests | `browse/test/commands.test.ts` |

## Related Docs

- `docs/designs/BROWSER_SKILLS_V1.md`
- `docs/domain-skills.md`
- `docs/REMOTE_BROWSER_ACCESS.md`
- `browse/SKILL.md`
