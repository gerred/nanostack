## Step 1: Design Analysis

1. If `$D` is available (`DESIGN_READY`), extract a structured implementation spec:

```bash
$D prompt --image <approved-variant.png> --output json
```

This returns colors, typography, layout structure, and component inventory via
GPT-4o vision.

2. If `$D` is not available, read the approved PNG inline using the Read tool.
   Describe the visual layout, colors, typography, and component structure yourself.

3. If in plan-driven or freeform mode, design from context:
   - Plan-driven: read the CEO plan and/or design review notes. Extract UI
     requirements, user flows, target audience, visual feel, content structure,
     and design constraints. Build the implementation spec from plan prose.
   - Freeform: use AskUserQuestion to gather purpose/audience, visual feel,
     content structure, and reference sites.

In both cases, describe the intended visual layout, colors, typography, and
component structure as the implementation spec. Generate realistic content from
the plan or user description; never use lorem ipsum.

4. Read `DESIGN.md` tokens. These override extracted values for system-level
   properties such as brand colors, font family, and spacing scale.

5. Output an "Implementation spec" summary: colors as hex, fonts with family and
   weights, spacing scale, component list, and layout type.

## Step 2: Smart Pretext API Routing

Analyze the approved design and classify it into a Pretext tier. Each tier uses
different Pretext APIs for optimal results:

| Design type | Pretext APIs | Use case |
|-------------|--------------|----------|
| Simple layout (landing, marketing) | `prepare()` + `layout()` | Resize-aware heights |
| Card/grid (dashboard, listing) | `prepare()` + `layout()` | Self-sizing cards |
| Chat/messaging UI | `prepareWithSegments()` + `walkLineRanges()` | Tight-fit bubbles, min-width |
| Content-heavy (editorial, blog) | `prepareWithSegments()` + `layoutNextLine()` | Text around obstacles |
| Complex editorial | Full engine + `layoutWithLines()` | Manual line rendering |

State the chosen tier and why. Reference the specific Pretext APIs that will be used.

## Step 2.5: Framework Detection

Check if the user's project uses a frontend framework:

```bash
[ -f package.json ] && cat package.json | grep -o '"react"\|"svelte"\|"vue"\|"@angular/core"\|"solid-js"\|"preact"' | head -1 || echo "NONE"
```

If a framework is detected, use AskUserQuestion:

> Detected [React/Svelte/Vue] in your project. What format should the output be?
> A) Vanilla HTML - self-contained preview file (recommended for first pass)
> B) [React/Svelte/Vue] component - framework-native with Pretext hooks

If the user chooses framework output, ask one follow-up:

> A) TypeScript
> B) JavaScript

For vanilla HTML: proceed to Step 3 with vanilla output. For framework output:
proceed to Step 3 with framework-specific patterns. If no framework is detected,
default to vanilla HTML with no question.

## Step 3: Generate Pretext-Native HTML

### Pretext Source Embedding

For vanilla HTML output, check for the vendored Pretext bundle:

```bash
_PRETEXT_VENDOR=""
_ROOT=$(git rev-parse --show-toplevel 2>/dev/null)
[ -n "$_ROOT" ] && [ -f "$_ROOT/.claude/skills/gstack/design-html/vendor/pretext.js" ] && _PRETEXT_VENDOR="$_ROOT/.claude/skills/gstack/design-html/vendor/pretext.js"
[ -z "$_PRETEXT_VENDOR" ] && [ -f ~/.claude/skills/gstack/design-html/vendor/pretext.js ] && _PRETEXT_VENDOR=~/.claude/skills/gstack/design-html/vendor/pretext.js
[ -n "$_PRETEXT_VENDOR" ] && echo "VENDOR: $_PRETEXT_VENDOR" || echo "VENDOR_MISSING"
```

- If `VENDOR` found: read the file and inline it in a `<script>` tag. The HTML
  file is fully self-contained with zero network dependencies.
- If `VENDOR_MISSING`: use CDN import as fallback:
  `<script type="module">import { prepare, layout, prepareWithSegments, walkLineRanges, layoutNextLine, layoutWithLines } from 'https://esm.sh/@chenglou/pretext'</script>`
  Add a comment: `<!-- FALLBACK: vendor/pretext.js missing, using CDN -->`

For framework output, add `@chenglou/pretext` to the project's dependencies:

```bash
[ -f bun.lockb ] && echo "bun add @chenglou/pretext" || \
[ -f pnpm-lock.yaml ] && echo "pnpm add @chenglou/pretext" || \
[ -f yarn.lock ] && echo "yarn add @chenglou/pretext" || \
echo "npm install @chenglou/pretext"
```

Run the detected install command, then use standard imports in the component.

### HTML Generation

Write a single file using the Write tool. Save vanilla HTML to:

`~/.gstack/projects/$SLUG/designs/<screen-name>-YYYYMMDD/finalized.html`

For framework output, save to:

`~/.gstack/projects/$SLUG/designs/<screen-name>-YYYYMMDD/finalized.[tsx|svelte|vue]`

Always include in vanilla HTML:

- Pretext source, inlined or CDN fallback.
- CSS custom properties for design tokens from `DESIGN.md` or Step 1 extraction.
- Google Fonts via `<link>` tags and a `document.fonts.ready` gate before first `prepare()`.
- Semantic HTML5: `<header>`, `<nav>`, `<main>`, `<section>`, `<footer>`.
- Responsive behavior via Pretext relayout, not just media queries.
- Breakpoint-specific adjustments at 375px, 768px, 1024px, and 1440px.
- ARIA attributes, heading hierarchy, and focus-visible states.
- `contenteditable` on text elements with MutationObserver to re-prepare and re-layout on edit.
- ResizeObserver on containers to re-layout on resize.
- `prefers-color-scheme` media query for dark mode.
- `prefers-reduced-motion` for animation respect.
- Real content extracted from the mockup; never lorem ipsum.

Never include these AI slop defaults:

- Purple/blue gradients as default.
- Generic 3-column feature grids.
- Center-everything layouts with no visual hierarchy.
- Decorative blobs, waves, or geometric patterns not in the mockup.
- Stock photo placeholder divs.
- Generic `Get Started` or `Learn More` CTAs not from the mockup.
- Rounded-corner cards with drop shadows as the default component.
- Emoji as visual elements.
- Generic testimonial sections.
- Cookie-cutter hero sections with left-text right-image.

After this contract is loaded, load the `design-html-pretext-api` runtime section
before wiring Pretext text layout.
