# Browse Headed/Proxy/Anti-Bot Guidance

Use this for sites that block headless browsers, fingerprint Playwright defaults, require an authenticated proxy, or need browser-native download handling.

```bash
# Visible Chromium; Linux without DISPLAY auto-spawns Xvfb.
browse --headed goto https://example.com

# SOCKS5 with auth; browse creates a local 127.0.0.1 bridge for credentials.
browse --proxy socks5://user:pass@residential.proxy.host:1080 goto https://example.com

# HTTP/HTTPS proxy passes through to Chromium.
browse --proxy http://corp-proxy:3128 goto https://example.com

# Browser-native download fallback for redirects, Content-Disposition, or anti-bot CDN.
browse download "https://protected.example.com/file" /tmp/file.bin --navigate

# Combined headed + proxy + navigate-download.
browse --headed --proxy socks5://user:pass@host:1080 download "https://protected.example.com/file" /tmp/file.bin --navigate
```

- Credential policy: pass proxy creds in the URL OR `BROWSE_PROXY_USER`/`BROWSE_PROXY_PASS`, never both; browse refuses ambiguous config with a clear hint.
- Daemon discipline: `--proxy` and `--headed` are daemon startup config. If an incompatible daemon is already running, browse refuses and tells you to `browse disconnect`; it never silently restarts and drops tab/cookie state.
- Stealth: headed/proxy mode masks `navigator.webdriver` with `--disable-blink-features=AutomationControlled` plus an init script. It does not fake `navigator.plugins`, `navigator.languages`, or `window.chrome`.
- Container support: headed Linux without `DISPLAY` picks a free `:99`, `:100`, ... and starts Xvfb. `browse disconnect` only cleans up when recorded PID cmdline and start-time match, avoiding PID-reuse mistakes.
- Failure modes: SOCKS5 upstream rejected/unreachable fails at startup after 3 retries/5s with redacted error; mid-stream upstream drop kills only the affected client connection; config mismatch exits 1 with a `browse disconnect` hint.
