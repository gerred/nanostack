# Browse Workflow Reference

Use env vars for test credentials: `export TEST_EMAIL="..." TEST_PASSWORD="..."`.

## Advanced Local HTML And Retina Screenshots

```bash
# Disk HTML: goto file:// so relative assets and URL state work.
$B goto file:///tmp/report.html
$B goto file://./docs/page.html        # cwd-relative
$B goto file://~/Documents/page.html   # home-relative

# Generated HTML: load-html uses setContent and replays through scale changes.
echo '<div class="tweet">hello</div>' > /tmp/tweet.html
$B load-html /tmp/tweet.html

$B viewport 480x600 --scale 2       # scale 1-3; refs invalidate after scale
$B load-html /tmp/tweet.html
$B screenshot /tmp/out.png --selector .tweet-card
```

Both file paths are scoped to cwd or `$TMPDIR`. Scale is capped at 1-3, recreates
the browser context, invalidates snapshot refs, and is not supported in headed mode.

## Puppeteer To Browse Cheatsheet

| Puppeteer | browse |
|---|---|
| `await page.goto(url)` | `$B goto <url>` |
| `await page.setContent(html)` | `$B load-html <file>` (or `$B goto file://<abs>`) |
| `await page.setViewport({width, height})` | `$B viewport WxH` |
| `await page.setViewport({width, height, deviceScaleFactor: 2})` | `$B viewport WxH --scale 2` |
| `await (await page.$('.x')).screenshot({path})` | `$B screenshot <path> --selector .x` |
| `await page.screenshot({fullPage: true, path})` | `$B screenshot <path>` (full page default) |
| `await page.screenshot({clip: {x, y, w, h}, path})` | `$B screenshot <path> --clip x,y,w,h` |

Tweet-renderer example:

```bash
echo '<div class="tweet-card" style="width:400px;height:200px;background:#1da1f2;color:white;padding:20px">hello</div>' > /tmp/tweet.html
$B viewport 480x600 --scale 2
$B load-html /tmp/tweet.html
$B screenshot /tmp/out.png --selector .tweet-card
```

Aliases: typing `setcontent` or `set-content` routes to `load-html` automatically. Typing a typo (`load-htm`) returns `Did you mean 'load-html'?`.

## CSS Inspector And Style Modification

```bash
# Inspect element CSS
$B inspect .header              # full CSS cascade for selector
$B inspect                      # latest picked element from sidebar
$B inspect --all                # include user-agent stylesheet rules
$B inspect --history            # show modification history

# Modify styles live
$B style .header background-color #1a1a1a   # modify CSS property
$B style --undo                              # revert last change
$B style --undo 2                            # revert specific change

# Clean screenshots
$B cleanup --all                 # remove ads, cookies, sticky, social
$B cleanup --ads --cookies       # selective cleanup
$B prettyscreenshot --cleanup --scroll-to ".pricing" --width 1440 ~/Desktop/hero.png
```

## Page And Production Check

```bash
$B goto https://yourapp.com
$B text
$B console
$B network
$B is visible ".hero-section"
$B screenshot /tmp/prod-check.png
```

## User Flow

```bash
$B goto https://app.example.com/login
$B snapshot -i
$B fill @e3 "$TEST_EMAIL"
$B fill @e4 "$TEST_PASSWORD"
$B click @e5
$B snapshot -D
$B is visible ".dashboard"
$B screenshot /tmp/after-login.png
```

## Dogfood Loop

```bash
$B goto https://app.example.com/new-feature
$B snapshot -i -a -o /tmp/feature-annotated.png
$B snapshot -C
$B click @e3
$B snapshot -D
$B is visible ".success-toast"
$B is enabled "#next-step-btn"
$B is checked "#agree-checkbox"
$B console
```

## Responsive, Crops, Uploads, And Dialogs

```bash
$B responsive /tmp/layout
$B viewport 375x812
$B screenshot /tmp/mobile.png
$B viewport 1440x900
$B screenshot /tmp/desktop.png
$B screenshot "#hero-banner" /tmp/hero.png
$B snapshot -i
$B screenshot @e3 /tmp/button.png
$B screenshot --clip 0,0,800,600 /tmp/above-fold.png
$B screenshot --viewport /tmp/viewport.png

$B goto https://app.example.com/upload
$B snapshot -i
$B upload @e3 /path/to/test-file.pdf
$B is visible ".upload-success"

$B dialog-accept
$B click "#delete-button"
$B dialog
$B snapshot -D
$B dialog-accept "my answer"
$B click "#rename-button"
```

## Auth, Compare, And Chain

Authenticated pages: import only from browsers you control.

```bash
$B cookie-import-browser
$B cookie-import-browser comet --domain .github.com
$B goto https://github.com/settings/profile
$B snapshot -i
$B screenshot /tmp/github-profile.png

$B diff https://staging.app.com https://prod.app.com
echo '[
  ["goto","https://app.example.com"],
  ["snapshot","-i"],
  ["fill","@e3","$TEST_EMAIL"],
  ["fill","@e4","$TEST_PASSWORD"],
  ["click","@e5"],
  ["snapshot","-D"],
  ["screenshot","/tmp/result.png"]
]' | $B chain
```

## Quick Assertions

```bash
$B is visible ".modal"
$B is enabled "#submit-btn"
$B is disabled "#submit-btn"
$B is checked "#agree"
$B is editable "#name-field"
$B is focused "#search-input"
$B js "document.body.textContent.includes('Success')"
$B js "document.querySelectorAll('.list-item').length"
$B attrs "#logo"
$B css ".button" "background-color"
```

## Tips

1. Navigate once, query many times.
2. Use `snapshot -i` first to get stable @refs.
3. Use `snapshot -D` after actions to verify exactly what changed.
4. Use `is` assertions instead of parsing page text.
5. Use `snapshot -a` for bug-report evidence.
6. Use `snapshot -C` for clickable divs missing from accessibility.
7. Check `console` after actions.
8. Use `chain` for long flows.
