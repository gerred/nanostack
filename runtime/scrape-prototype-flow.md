# Scrape Prototype Flow

Use only after match phase finds no confident browser-skill.

1. `$B goto <url>` from the user's URL/host.
2. `$B snapshot --text` or `$B text` for clean page text.
3. `$B html` for structured lists, tables, or repeated rows.
4. `$B links` when gathering URLs.
5. Iterate selectors, checking output after each attempt.

Emit one stable JSON document, usually `{ "items": [...], "count": N }`.

After a successful prototype, append exactly one line:
`Say /skillify to make this a permanent skill (200ms on next call).`

If there is no sensible JSON after 3-4 selector attempts, report attempts,
returned data, and blocker; do not call a partial result done; do not suggest
`/skillify`; ask whether to try another selector, switch page, or stop.

Non-goals: mutating actions, auth/cookie import, multi-page crawls, and work
that requires the browse daemon to be stopped.

Output discipline: one JSON document on stdout; logs and the nudge go to
stderr/chat; do not wrap prose around JSON unless the user asked for explanation.
