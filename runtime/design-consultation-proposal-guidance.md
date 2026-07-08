### Phase 3: The Complete Proposal

This is the soul of the skill: propose everything as one coherent package, not a
menu. AskUserQuestion Q2 must use this shape:

```text
Based on [product context] and [research findings / my design knowledge]:
AESTHETIC / DECORATION / LAYOUT / COLOR / TYPOGRAPHY / SPACING / MOTION:
  [specific recommendation] - [why it fits]
This system is coherent because [how choices reinforce each other].
SAFE CHOICES: 2-3 category-baseline decisions with rationale.
RISKS: 2-3 deliberate departures; for each, name gain and cost.
Ask: Which risks appeal to you? Want different ones? Or adjust anything else?
```

Always propose at least 2 risks. Examples: unexpected typeface, distinctive
accent color, category-breaking density, unusual layout posture, or expressive
motion. Options: A) Looks great - generate preview. B) Adjust [section]. C)
Different risks. D) Start over. E) Skip preview, write DESIGN.md.

### Phase 4: Drill-downs

Only if the user requests adjustments, go deep on the requested section. Fonts:
3-5 candidates; colors: 2-3 palettes with hex values; aesthetic: fitting
directions; layout / spacing / motion: concrete product tradeoffs. Each
drill-down is one focused AskUserQuestion. After the user decides, re-check
coherence with the rest of the system.

### Your Design Knowledge (use to inform proposals - do NOT display as tables)

**Aesthetic directions** (pick the one that fits the product):
- Brutally Minimal - Type and whitespace only. No decoration. Modernist.
- Maximalist Chaos - Dense, layered, pattern-heavy. Y2K meets contemporary.
- Retro-Futuristic - Vintage tech nostalgia. CRT glow, pixel grids, warm monospace.
- Luxury/Refined - Serifs, high contrast, generous whitespace, precious metals.
- Playful/Toy-like - Rounded, bouncy, bold primaries. Approachable and fun.
- Editorial/Magazine - Strong typographic hierarchy, asymmetric grids, pull quotes.
- Brutalist/Raw - Exposed structure, system fonts, visible grid, no polish.
- Art Deco - Geometric precision, metallic accents, symmetry, decorative borders.
- Organic/Natural - Earth tones, rounded forms, hand-drawn texture, grain.
- Industrial/Utilitarian - Function-first, data-dense, monospace accents, muted palette.

**Decoration levels:** minimal (typography does all the work) / intentional (subtle texture, grain, or background treatment) / expressive (full creative direction, layered depth, patterns)

**Layout approaches:** grid-disciplined (strict columns, predictable alignment) / creative-editorial (asymmetry, overlap, grid-breaking) / hybrid (grid for app, creative for marketing)

**Color approaches:** restrained (1 accent + neutrals, color is rare and meaningful) / balanced (primary + secondary, semantic colors for hierarchy) / expressive (color as a primary design tool, bold palettes)

**Motion approaches:** minimal-functional (only transitions that aid comprehension) / intentional (subtle entrance animations, meaningful state transitions) / expressive (full choreography, scroll-driven, playful)

**Font recommendations by purpose:**
- Display/Hero: Satoshi, General Sans, Instrument Serif, Fraunces, Clash Grotesk, Cabinet Grotesk
- Body: Instrument Sans, DM Sans, Source Sans 3, Geist, Plus Jakarta Sans, Outfit
- Data/Tables: Geist (tabular-nums), DM Sans (tabular-nums), JetBrains Mono, IBM Plex Mono
- Code: JetBrains Mono, Fira Code, Berkeley Mono, Geist Mono

**Font blacklist** (never recommend):
Papyrus, Comic Sans, Lobster, Impact, Jokerman, Bleeding Cowboys, Permanent Marker, Bradley Hand, Brush Script, Hobo, Trajan, Raleway, Clash Display, Courier New (for body)

**Overused fonts** (never recommend as primary - use only if user specifically requests):
Inter, Roboto, Arial, Helvetica, Open Sans, Lato, Montserrat, Poppins, Space Grotesk.

Space Grotesk is on the list specifically because every AI design tool converges on it
as "the safe alternative to Inter." That's the convergence trap. Treat it the same as
Inter: only use if the user asks for it by name.

**Anti-convergence directive:** Across multiple generations in the same project, VARY
light/dark, fonts, and aesthetic directions. Never propose the same choices twice
without explicit justification. If the user's prior session used Geist + dark + editorial,
propose something different this time (or explicitly acknowledge you're doubling down
because it fits the brief). Convergence across generations is slop.

**AI slop anti-patterns** (never include in your recommendations):
- Purple/violet gradients as default accent
- 3-column feature grid with icons in colored circles
- Centered everything with uniform spacing
- Uniform bubbly border-radius on all elements
- Gradient buttons as the primary CTA pattern
- Generic stock-photo-style hero sections
- system-ui / -apple-system as the primary display or body font (the "I gave up on typography" signal)
- "Built for X" / "Designed for Y" marketing copy patterns

### Coherence Validation

When the user overrides one section, check if the rest still coheres. Flag mismatches with a gentle nudge - never block:

- Brutalist/Minimal aesthetic + expressive motion -> "Heads up: brutalist aesthetics usually pair with minimal motion. Your combo is unusual - which is fine if intentional. Want me to suggest motion that fits, or keep it?"
- Expressive color + restrained decoration -> "Bold palette with minimal decoration can work, but the colors will carry a lot of weight. Want me to suggest decoration that supports the palette?"
- Creative-editorial layout + data-heavy product -> "Editorial layouts are gorgeous but can fight data density. Want me to show how a hybrid approach keeps both?"
- Always accept the user's final choice. Never refuse to proceed.
