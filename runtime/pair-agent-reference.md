## Pair Agent Reference

Load after pairing, or for permissions, host setup, errors, or revocation.

## What The Remote Agent Can Do

Default read+write access:
- Navigate to URLs, click elements, fill forms, and take screenshots.
- Read page text, HTML, and snapshots.
- Create new tabs; each agent owns its own tab.
- Cannot execute arbitrary JavaScript, read cookies, or access storage.

Admin access (`--admin`) adds JS, cookies, and storage. Use only for agents you fully trust.

## Troubleshooting

- "Tab not owned by your agent": tell the remote agent to run `newtab` first.
- "Domain not allowed": re-pair with broader domain access or no domain restriction.
- "Rate limit exceeded": the agent is sending more than 10 requests/second; wait for `Retry-After` and slow down.
- "Token expired": the 24-hour session expired; run `/pair-agent` again.
- Agent cannot reach server: if remote, check ngrok in `$B status`; if local, check browse server.

## Platform Notes

- OpenClaw / AlphaClaw: instruction block uses `exec curl`; local credentials write to `~/.openclaw/skills/gstack/browse-remote.json`.
- Codex: curl commands work through `codex exec`; local credentials write to `~/.codex/skills/gstack/browse-remote.json`.
- Cursor: terminal commands work as-is; local credentials write to `~/.cursor/skills/gstack/browse-remote.json`.

## Revoking Access

```bash
$B tunnel revoke AGENT_NAME
```

Rotate root token and invalidate all scoped tokens:

```bash
$B tunnel rotate
```
