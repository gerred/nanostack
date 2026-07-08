# Setup Deploy Platform Config

## Step 1: Existing config

```bash
grep -A 20 "## Deploy Configuration" CLAUDE.md 2>/dev/null || echo "NO_CONFIG"
```

If config exists, show it and ask:
- A) Reconfigure from scratch (overwrite existing)
- B) Edit specific fields
- C) Done -- configuration looks correct

Recommend A if the setup changed. If the user picks C, stop.

## Step 2: Detect platform

Run:

```bash
{{BIN_DIR}}/gstack-deploy-detect 2>/dev/null || ./bin/gstack-deploy-detect
```

## Step 3: Platform-specific setup

Based on Step 2 detection, gather the platform-specific values below. Always
show the detected config and confirm before writing unless the user explicitly
asked for a non-interactive setup.

### Fly.io

If `fly.toml` exists:
- Extract app name: `grep -m1 "^app" fly.toml | sed 's/app = "\(.*\)"/\1/'`
- Check CLI presence with `which fly 2>/dev/null`; if present, `fly status --app {app} 2>/dev/null`.
- Infer production URL `https://{app}.fly.dev`.
- Set deploy status command `fly status --app {app}`.
- Set health check to the inferred URL, or `/health` if the app exposes one.
- Ask the user to confirm; some Fly apps use custom domains.

### Render

If `render.yaml` exists:
- Extract service name and type from `render.yaml`.
- Check only the API key prefix with `echo $RENDER_API_KEY | head -c 4`; never print the full key.
- Infer URL `https://{service-name}.onrender.com`.
- Render auto-deploys from the connected branch, so deploy workflow is `auto-deploy on push`.
- Health check defaults to the inferred URL. Ask the user to confirm because Render names and custom domains vary.
- `/land-and-deploy` should poll the Render URL until it serves the new version.

### Vercel

If `vercel.json` or `.vercel` exists:
- Check CLI presence with `which vercel 2>/dev/null`.
- If present, inspect `vercel ls --prod 2>/dev/null | head -3`.
- Vercel deploys previews on PRs and production on merge to main.
- Use the production URL from project settings as the health check.

### Netlify

If `netlify.toml` exists:
- Extract site info from `netlify.toml`.
- Netlify normally auto-deploys on push.
- Use the production site URL as the health check.

### GitHub Actions only

If deploy workflows were detected but no platform config was found:
- Read the workflow file.
- Extract the deploy target if the file names one.
- Ask the user for the production URL.

### Custom / manual

If nothing was detected, use AskUserQuestion to gather:
- Deploy trigger: automatic on push, GitHub Actions workflow, deploy script or CLI, manual dashboard/SSH, or no deploy because this is a library/CLI/tool.
- Production URL as free text.
- Success check: HTTP health URL, CLI command, GitHub Actions status, or manual URL load.
- Optional pre-merge and post-merge hooks.

## Step 4: Write configuration

Read `CLAUDE.md` or create it. Replace the existing `## Deploy Configuration`
section if present; otherwise append this block:

```markdown
## Deploy Configuration (configured by /setup-deploy)
- Platform: {platform}
- Production URL: {url}
- Deploy workflow: {workflow file or "auto-deploy on push"}
- Deploy status command: {command or "HTTP health check"}
- Merge method: {squash/merge/rebase}
- Project type: {web app / API / CLI / library}
- Post-deploy health check: {health check URL or command}

### Custom deploy hooks
- Pre-merge: {command or "none"}
- Deploy trigger: {command or "automatic on push to main"}
- Deploy status: {command or "poll production URL"}
- Health check: {URL or command}
```

## Step 5: Verify

After writing, verify what can be verified without exposing secrets:

```bash
curl -sf "{health-check-url}" -o /dev/null -w "%{http_code}" 2>/dev/null || echo "UNREACHABLE"
```

```bash
{deploy-status-command} 2>/dev/null | head -5 || echo "COMMAND_FAILED"
```

Report failures as warnings, not blockers. The config may still be useful when
a health URL is temporarily unreachable or a platform CLI is not installed.

## Step 6: Summary

Print this shape:

```text
DEPLOY CONFIGURATION - COMPLETE
Platform:      {platform}
URL:           {url}
Health check:  {health check}
Status cmd:    {status command}
Merge method:  {merge method}

Saved to CLAUDE.md. /land-and-deploy will use these settings automatically.

Next steps:
- Run /land-and-deploy to merge and deploy your current PR
- Edit the "## Deploy Configuration" section in CLAUDE.md to change settings
- Run /setup-deploy again to reconfigure
```

## Important Rules

- Never expose secrets; do not print full API keys, tokens, or passwords.
- Confirm before writing by showing the detected config first.
- `CLAUDE.md` is source of truth; do not create a separate config file.
- Re-runs overwrite the previous deploy block cleanly.
- Platform CLIs are optional; fall back to URL-based health checks.
