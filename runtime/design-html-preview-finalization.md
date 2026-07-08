## Step 3.5: Live Reload Server

After writing the HTML file, start a simple HTTP server for live preview:

```bash
_OUTPUT_DIR=$(dirname <path-to-finalized.html>)
cd "$_OUTPUT_DIR"
python3 -m http.server 0 --bind 127.0.0.1 &
_SERVER_PID=$!
_PORT=$(lsof -i -P -n | grep "$_SERVER_PID" | grep LISTEN | awk '{print $9}' | cut -d: -f2 | head -1)
echo "SERVER: http://localhost:$_PORT/finalized.html"
echo "PID: $_SERVER_PID"
```

If python3 is not available, fall back to:

```bash
open <path-to-finalized.html>
```

Tell the user: "Live preview running at http://localhost:$_PORT/finalized.html.
After each edit, just refresh the browser (Cmd+R) to see changes."

When the refinement loop ends in Step 4, kill the server:

```bash
kill $_SERVER_PID 2>/dev/null || true
```

## Step 4: Preview + Refinement Loop

### Verification Screenshots

If `$B` is available, take verification screenshots at 3 viewports:

```bash
$B goto "file://<path-to-finalized.html>"
$B screenshot /tmp/gstack-verify-mobile.png --width 375
$B screenshot /tmp/gstack-verify-tablet.png --width 768
$B screenshot /tmp/gstack-verify-desktop.png --width 1440
```

Show all three screenshots inline using the Read tool. Check for text overflow,
layout collapse, and responsive breakage. If issues are found, note them and fix
before presenting to the user.

If `$B` is not available, skip verification and note: "Browse binary not
available. Skipping automated viewport verification."

### Refinement Loop

Loop:

1. If server is running, tell user to open `http://localhost:PORT/finalized.html`.
   Otherwise, open `<path>/finalized.html`.
2. If an approved mockup PNG exists, show it inline with the Read tool for visual
   comparison. In plan-driven or freeform mode, skip this step.
3. AskUserQuestion:
   - With mockup: "The HTML is live in your browser. Here's the approved mockup
     for comparison. Try: resize the window (text should reflow dynamically),
     click any text (it's editable, layout recomputes instantly). What needs to
     change? Say 'done' when satisfied."
   - Without mockup: "The HTML is live in your browser. Try: resize the window
     (text should reflow dynamically), click any text (it's editable, layout
     recomputes instantly). What needs to change? Say 'done' when satisfied."
4. If the user says "done", "ship it", "looks good", or "perfect", exit loop and
   go to Step 5.
5. Apply feedback using targeted Edit tool changes on the HTML file. Do not
   regenerate the entire file; the user may have manual contenteditable edits.
6. Give a 2-3 line summary of what changed.
7. If verification screenshots are available, re-take them to confirm the fix.
8. Repeat.

Maximum 10 iterations. If the user has not said "done" after 10, use
AskUserQuestion: "We've done 10 rounds of refinement. Want to continue iterating
or call it done?"

## Step 5: Save & Next Steps

### Design Token Extraction

If no `DESIGN.md` exists in the repo root, offer to create one from the generated
HTML. Extract CSS custom properties, font families and weights, color palette,
spacing scale, border radius values, and shadow values.

Use AskUserQuestion:

> No DESIGN.md found. I can extract the design tokens from the HTML we just built
> and create a DESIGN.md for your project. This means future /design-shotgun and
> /design-html runs will be style-consistent automatically.
> A) Create DESIGN.md from these tokens
> B) Skip - I'll handle the design system later

If A: write `DESIGN.md` to the repo root with the extracted tokens.

### Save Metadata

Write `finalized.json` alongside the HTML:

```json
{
  "source_mockup": "<approved variant PNG path or null>",
  "source_plan": "<CEO plan path or null>",
  "mode": "<approved-mockup|plan-driven|freeform|evolve>",
  "html_file": "<path to finalized.html or component file>",
  "pretext_tier": "<selected tier>",
  "framework": "<vanilla|react|svelte|vue>",
  "iterations": <number of refinement iterations>,
  "date": "<ISO 8601>",
  "screen": "<screen name>",
  "branch": "<current branch>"
}
```

### Next Steps

Use AskUserQuestion:

> Design finalized with Pretext-native layout. What's next?
> A) Copy to project - copy the HTML/component into your codebase
> B) Iterate more - keep refining
> C) Done - I'll use this as a reference

## Important Rules

- Source of truth fidelity over code elegance. When an approved mockup exists,
  pixel-match it. If that requires `width: 312px` instead of a CSS grid class,
  that is correct. In plan-driven or freeform mode, user feedback during the
  refinement loop is the source of truth.
- Always use Pretext for text layout. Even simple designs benefit from correct
  height computation on resize.
- Use surgical edits in the refinement loop. Use Edit for targeted changes, not
  Write to regenerate the whole file.
- Real content only. Extract mockup text, use plan content, or generate realistic
  content from the user's description. Never use `Lorem ipsum`, `Your text here`,
  or placeholder content.
- One page per invocation. For multi-page designs, run `/design-html` once per page.
