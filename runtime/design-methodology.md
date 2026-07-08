## Design Review Methodology

Use this methodology for `/design-review` baseline audit phases. Keep the
findings specific enough to fix from source code.

### Modes

- **Full (default):** 5-8 reachable pages, full checklist, responsive
  screenshots, interaction flow testing, complete report.
- **Quick (`--quick`):** homepage plus two key pages, first impression, design
  system extraction, abbreviated checklist.
- **Deep (`--deep`):** 10-15 pages, major interactions, exhaustive checklist.
- **Diff-aware:** when on a feature branch with no URL, map changed files to
  affected pages/routes, detect a running app, and audit only impacted paths.
- **Regression:** if `design-baseline.json` exists or `--regression` is passed,
  compare category grade deltas, new findings, and resolved findings.

### Phase 1: First Impression

1. Navigate to the target URL.
2. Save a full-page desktop screenshot:
   `$B screenshot "$REPORT_DIR/screenshots/first-impression.png"`.
3. Write the first impression in first person:
   - The site communicates what?
   - What stands out?
   - What are the first three things my eye sees?
   - One-word gut verdict?
4. Run the page-area test: can each visible area be named in two seconds?

### Phase 2: Design System Extraction

Extract what is rendered, not only what docs claim:

```bash
$B js "JSON.stringify([...new Set([...document.querySelectorAll('*')].slice(0,500).map(e => getComputedStyle(e).fontFamily))])"
$B js "JSON.stringify([...new Set([...document.querySelectorAll('*')].slice(0,500).flatMap(e => [getComputedStyle(e).color, getComputedStyle(e).backgroundColor]).filter(c => c !== 'rgba(0, 0, 0, 0)'))])"
$B js "JSON.stringify([...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].map(h => ({tag:h.tagName, text:h.textContent.trim().slice(0,50), size:getComputedStyle(h).fontSize, weight:getComputedStyle(h).fontWeight})))"
$B js "JSON.stringify([...document.querySelectorAll('a,button,input,[role=button]')].filter(e => {const r=e.getBoundingClientRect(); return r.width>0 && (r.width<44||r.height<44)}).map(e => ({tag:e.tagName, text:(e.textContent||'').trim().slice(0,30), w:Math.round(e.getBoundingClientRect().width), h:Math.round(e.getBoundingClientRect().height)})).slice(0,20))"
$B perf
```

Report fonts, color palette, heading scale, spacing patterns, touch target
violations, and performance baseline. If no `DESIGN.md` exists, offer to save
the inferred system as a baseline.

### Phase 3: Page-By-Page Audit

For each page:

```bash
$B goto <url>
$B snapshot -i -a -o "$REPORT_DIR/screenshots/{page}-annotated.png"
$B responsive "$REPORT_DIR/screenshots/{page}"
$B console --errors
$B perf
```

If navigation redirects to `/login`, `/signin`, `/auth`, or `/sso`, ask whether
to import cookies via `/setup-browser-cookies`.

Run the trunk test on every page. Score PASS, PARTIAL, or FAIL. A FAIL is a
high-impact finding.

### Checklist Categories

Apply these ten categories to each page. Every finding needs impact
`high|medium|polish`, category, evidence, and a fix.

1. **Visual hierarchy and composition:** focal point, primary CTA, eye flow,
   noise, density, z-index, above-fold clarity, squint test, intentional space.
2. **Typography:** font count, scale ratio, line height, measure, heading order,
   weight contrast, default-font risk, balanced headings, curly quotes,
   ellipsis, tabular numbers, minimum sizes, no lowercase letterspacing.
3. **Color and contrast:** coherent palette, WCAG contrast, semantic colors,
   no color-only encoding, dark-mode elevation, off-white text, desaturated dark
   accents, `color-scheme`, color-blind safety, warm/cool neutral consistency.
4. **Spacing and layout:** grid consistency, 4px/8px scale, alignment, rhythm,
   radius hierarchy, nested radius math, no mobile horizontal scroll, max
   content width, safe-area insets, URL state, CSS layout, breakpoints.
5. **Interaction states:** hover, focus-visible, active, disabled, loading,
   empty, error, success, 44px touch targets, pointer cursor, mindless choices.
6. **Responsive design:** mobile-specific layout, readable text, image
   containment, navigation collapse, form ergonomics, no zoom lockout.
7. **Motion and animation:** easing, duration, purpose, reduced-motion support,
   no `transition: all`, transform/opacity preferred.
8. **Content and microcopy:** warm empty states, specific errors, concrete
   buttons, no placeholder/lorem ipsum, truncation, active voice, real ellipsis,
   destructive confirmation, happy-talk and instruction word count.
9. **AI slop detection:** apply `design-hard-rules` and flag blacklist patterns.
10. **Performance as design:** LCP, CLS, skeleton quality, image dimensions and
    formats, font loading, no visible font flash.

### Phase 4: Interaction Flow Review

Walk 2-3 key flows:

```bash
$B snapshot -i
$B click @e3
$B snapshot -D
```

Evaluate response feel, transition quality, feedback clarity, and form polish.
Narrate in first person and name exact elements.

Track goodwill across the flow. Start at 70/100; subtract for hidden info,
format punishment, unnecessary requests, tours/interstitials, sloppy appearance,
and ambiguous choices; add for obvious top tasks, upfront limits/costs, saved
steps, graceful recovery, and apologies. Report the biggest drains/fills.

### Phase 5: Cross-Page Consistency

Compare screenshots and observations for nav, footer, component reuse, tone,
button styling, spacing rhythm, responsive behavior, and repeated content
patterns.

### Phase 6: Compile Report

Write the report to `.gstack/design-reports/design-audit-{domain}-{YYYY-MM-DD}.md`
and the project-scoped `~/.gstack/projects/{slug}/{user}-{branch}-design-audit-{datetime}.md`.

Also write `design-baseline.json` for regression mode:

```json
{
  "date": "YYYY-MM-DD",
  "url": "<target>",
  "designScore": "B",
  "aiSlopScore": "C",
  "categoryGrades": { "hierarchy": "A", "typography": "B" },
  "findings": [{ "id": "FINDING-001", "title": "...", "impact": "high", "category": "typography" }]
}
```

The report must include first impression, inferred design system, page findings,
interaction findings, goodwill score, design score, AI slop score, screenshots,
and prioritized fix list.
