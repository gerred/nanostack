## Design Consultation Research

Use this only if the user opted into competitive/current design research. If the
user said no research, skip this section entirely and proceed with built-in design
knowledge.

### Step 1: Identify What's Out There

Use WebSearch to find 5-10 products in the user's space. Start with:

- `[product category] website design`
- `[product category] best websites 2025`
- `best [industry] web apps`

Prefer current, inspectable products over listicles. The goal is not a citation
dump; it is a design landscape read.

### Step 2: Visual Research With Browse

If the browse binary is available (`$B` is set), visit the top 3-5 sites and
capture visual evidence:

```bash
$B goto "https://example-site.com"
$B screenshot "/tmp/design-research-site-name.png"
$B snapshot
```

For each site, analyze fonts actually used, color palette, layout approach,
spacing density, and aesthetic direction. Screenshots give the feel; snapshots
give structure. If a site blocks the headless browser or requires login, skip it
and note why.

If browse is unavailable, use WebSearch results and built-in design knowledge.
If WebSearch is also unavailable, use built-in design knowledge and say so.

### Step 3: Three-Layer Synthesis

- **Layer 1 - tried and true:** What patterns does every product in this category
  share? These are table stakes.
- **Layer 2 - new and popular:** What are search results and current design
  discourse saying? What patterns are emerging?
- **Layer 3 - first principles:** Given this product's users and positioning, is
  the conventional design approach wrong? Where should we deliberately break
  from category norms?

### Eureka Check

If Layer 3 reveals a genuine design insight, name it:

`EUREKA: Every [category] product does X because they assume [assumption]. But this product's users [evidence] - so we should do Y instead.`

Log the eureka moment using the skill preamble's learning flow.

### Research Summary

Summarize conversationally:

> I looked at what's out there. Here's the landscape: they converge on [patterns].
> Most of them feel [observation]. The opportunity to stand out is [gap]. Here's
> where I'd play it safe and where I'd take a risk...

Graceful degradation:

- Browse available: screenshots + snapshots + WebSearch
- Browse unavailable: WebSearch only
- WebSearch unavailable: built-in design knowledge
