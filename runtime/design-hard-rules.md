## Design Hard Rules

Classify the surface before judging it:

- **MARKETING/LANDING PAGE:** hero-driven, brand-forward, conversion-focused.
- **APP UI:** workspace-driven, data-dense, task-focused.
- **HYBRID:** apply landing rules to marketing sections and app rules to
  functional sections.

### Hard Rejection Criteria

Flag any of these immediately:

1. Generic SaaS card grid as first impression.
2. Beautiful image with weak brand.
3. Strong headline with no clear action.
4. Busy imagery behind text.
5. Sections repeating the same mood statement.
6. Carousel with no narrative purpose.
7. App UI made of stacked cards instead of layout.

### Litmus Checks

Answer YES/NO for each, and use disagreement as a finding:

1. Brand/product unmistakable in first screen?
2. One strong visual anchor present?
3. Page understandable by scanning headlines only?
4. Each section has one job?
5. Are cards actually necessary?
6. Does motion improve hierarchy or atmosphere?
7. Would design feel premium with all decorative shadows removed?

### Landing page rules

- First viewport is one composition, not a dashboard.
- Brand hierarchy is brand/product, headline, supporting copy, CTA.
- Typography is expressive and purposeful; avoid default stacks.
- Hero is full-bleed and edge-to-edge, not an inset rounded preview.
- Hero budget: brand, one headline, one supporting sentence, one CTA group, one
  primary image or scene.
- No cards in the hero unless the card is the interaction.
- One job per section.
- Include 2-3 intentional motions where motion improves hierarchy.
- Use a real color system; avoid purple-on-white defaults.
- Product copy beats design commentary.

### App UI rules

- Calm surface hierarchy, strong typography, few colors.
- Dense but readable, with minimal chrome.
- Organize primary workspace, navigation, secondary context, and one accent.
- Avoid dashboard-card mosaics, thick borders, decorative gradients, and
  ornamental icons.
- Copy is utility language: orientation, status, action.
- Cards only when the card is the interaction.
- Section headings describe the area or action, not vague mood.

### Universal rules

- Define CSS variables or tokens for the color system.
- Do not use Inter, Roboto, Arial, Helvetica, Open Sans, Lato, Montserrat,
  Poppins, `system-ui`, or `-apple-system` as the primary display/body font
  unless the product has a specific reason.
- One job per section.
- If deleting 30% of the copy improves it, keep deleting.
- Cards earn their existence; no decorative card grids.
- Body text must be at least 16px and meet 4.5:1 contrast.
- Form fields need persistent labels; placeholders are not labels.
- Preserve visited vs unvisited link distinction.
- A heading must sit closer to the section it introduces than to the previous
  section.

### AI Slop Blacklist

Flag these patterns as AI-generated unless the product context genuinely
justifies them:

1. Purple/violet/indigo gradients or blue-to-purple color schemes.
2. 3-column feature grid with icon-in-circle, bold title, and two-line copy.
3. Icons in colored circles as section decoration.
4. Centered everything.
5. Uniform bubbly border radius on every element.
6. Decorative blobs, floating circles, wavy dividers.
7. Emoji as design elements.
8. Colored left-border cards.
9. Generic hero copy such as "Welcome to", "Unlock the power of", or "Your
   all-in-one solution".
10. Cookie-cutter rhythm: hero, three features, testimonials, pricing, CTA.

Source: OpenAI "Designing Delightful Frontends with GPT-5.4" plus gstack design
methodology.
