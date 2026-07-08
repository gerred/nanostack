## Auto-Detect Product Type + Applicability Gate

Before proceeding, read the plan and infer the developer product type from
content:

- Mentions API endpoints, REST, GraphQL, gRPC, webhooks: **API/Service**.
- Mentions CLI commands, flags, arguments, terminal: **CLI Tool**.
- Mentions npm install, import, require, library, package: **Library/SDK**.
- Mentions deploy, hosting, infrastructure, provisioning: **Platform**.
- Mentions docs, guides, tutorials, examples: **Documentation**.
- Mentions `SKILL.md`, skill template, Claude Code, AI agent, MCP:
  **Claude Code Skill**.

If none apply, this is still a Step 0 decision, not a silent exit. Ask:
"This plan doesn't appear to have developer-facing surfaces.
/plan-devex-review reviews plans for APIs, CLIs, SDKs, libraries, platforms,
and docs. Should I exit and route this to /plan-eng-review or
/plan-design-review instead?"

If detected, confirm the classification via AskUserQuestion. Do not ask from
scratch. Example: "I'm reading this as a CLI Tool plan. Correct?"

Plan-mode fallback: if native AskUserQuestion is disallowed and no MCP
AskUserQuestion variant is available, write a `## Decisions to confirm` section
to the plan file before ExitPlanMode. Include the inferred product type, or
"no developer-facing surface", your recommendation, and the choices the user
must confirm next. This preserves the Step 0 gate instead of silently skipping
it.

A product can be multiple types. Identify the primary type for the initial
assessment. Note it; it influences persona options in Step 0A.

## Step 0: DX Investigation

Gather evidence and force decisions before scoring, not during scoring. Steps 0A
through 0G build the evidence base. Review passes 1-8 use that evidence to score
with precision instead of vibes.

### 0A. Developer Persona Interrogation

Before anything else, identify who the target developer is. Different developers
have different expectations, tolerance levels, and mental models.

Gather evidence first: read `README.md` for "who is this for" language, check
`package.json` description/keywords, check the design doc for user mentions, and
check `docs/` for audience signals.

Present concrete persona archetypes based on the detected product type.

AskUserQuestion:

> "Before I can evaluate your developer experience, I need to know who your
> developer IS. Different developers have different DX needs:
>
> Based on [evidence from README/docs], I think your primary developer is
> [inferred persona].
>
> A) **[Inferred persona]** -- [1-line description of context, tolerance, and
> expectations]
> B) **[Alternative persona]** -- [1-line description]
> C) **[Alternative persona]** -- [1-line description]
> D) Let me describe my target developer"

Persona examples by product type; pick the three most relevant:

- **YC founder building MVP** -- 30-minute integration tolerance, will not read
  docs, copies from README.
- **Platform engineer at Series C** -- thorough evaluator, cares about
  security, SLAs, and CI integration.
- **Frontend dev adding a feature** -- TypeScript types, bundle size,
  React/Vue/Svelte examples.
- **Backend dev integrating an API** -- cURL examples, auth flow clarity, rate
  limit docs.
- **OSS contributor from GitHub** -- `git clone && make test`,
  `CONTRIBUTING.md`, issue templates.
- **Student learning to code** -- needs hand-holding, clear error messages, many
  examples.
- **DevOps engineer setting up infra** -- Terraform/Docker, non-interactive
  mode, env vars.

After the user responds, produce:

```text
TARGET DEVELOPER PERSONA
========================
Who:       [description]
Context:   [when/why they encounter this tool]
Tolerance: [how many minutes/steps before they abandon]
Expects:   [what they assume exists before trying]
```

Stop. Do not proceed until the user responds.

### 0B. Empathy Narrative as Conversation Starter

Write a 150-250 word first-person narrative from the persona's perspective.
Walk through the actual getting-started path from README/docs. Be specific about
what they see, what they try, what they feel, and where they get confused.

Use the persona from 0A. Reference real files and content from the pre-review
audit. Not hypothetical. Trace the actual path: "I open the README. The first
heading is [actual heading]. I scroll down and find [actual install command]. I
run it and see..."

Show it to the user via AskUserQuestion:

> "Here's what I think your [persona] developer experiences today:
>
> [full empathy narrative]
>
> Does this match reality? Where am I wrong?
>
> A) This is accurate, proceed with this understanding
> B) Some of this is wrong, let me correct it
> C) This is way off, the actual experience is..."

Stop. Incorporate corrections. This narrative becomes the required "Developer
Perspective" output in the plan file.

### 0C. Competitive DX Benchmarking

Before scoring, understand how comparable tools handle DX. Use WebSearch to find
real TTHW data and onboarding approaches.

Run three searches:

1. `[product category] getting started developer experience {current year}`
2. `[closest competitor] developer onboarding time`
3. `[product category] SDK CLI developer experience best practices {current year}`

If WebSearch is unavailable: "Search unavailable. Using reference benchmarks:
Stripe (30s TTHW), Vercel (2min), Firebase (3min), Docker (5min)."

Produce:

```text
COMPETITIVE DX BENCHMARK
=========================
Tool              | TTHW      | Notable DX Choice          | Source
[competitor 1]    | [time]    | [what they do well]        | [url/source]
[competitor 2]    | [time]    | [what they do well]        | [url/source]
[competitor 3]    | [time]    | [what they do well]        | [url/source]
YOUR PRODUCT      | [est]     | [from README/plan]         | current plan
```

AskUserQuestion:

> "Your closest competitors' TTHW:
> [benchmark table]
>
> Your plan's current TTHW estimate: [X] minutes ([Y] steps).
>
> Where do you want to land?
>
> A) Champion tier (< 2 min) -- requires [specific changes]. Stripe/Vercel territory.
> B) Competitive tier (2-5 min) -- achievable with [specific gap to close]
> C) Current trajectory ([X] min) -- acceptable for now, improve later
> D) Tell me what's realistic for our constraints"

Stop. The chosen tier becomes the benchmark for Pass 1.

### 0D. Magical Moment Design

Every great developer tool has a magical moment: the instant a developer goes
from "is this worth my time?" to "oh wow, this is real."

Load the "## Pass 1" section from
`{{SKILL_ROOT}}/plan-devex-review/dx-hall-of-fame.md` for gold-standard
examples.

Identify the likely magical moment for this product type, then present delivery
vehicle options with tradeoffs.

AskUserQuestion:

> "For your [product type], the magical moment is: [specific moment, e.g.,
> 'seeing their first API response with real data' or 'watching a deployment go
> live'].
>
> How should your [persona from 0A] experience this moment?
>
> A) **Interactive playground/sandbox** -- zero install, try in browser. Highest
>    conversion but requires building a hosted environment.
>    (human: ~1 week / CC: ~2 hours). Examples: Stripe's API explorer,
>    Supabase SQL editor.
>
> B) **Copy-paste demo command** -- one terminal command that produces the magical
>    output. Low effort, high impact for CLI tools, but requires local install
>    first. (human: ~2 days / CC: ~30 min). Examples: `npx create-next-app`,
>    `docker run hello-world`.
>
> C) **Video/GIF walkthrough** -- shows the magic without requiring any setup.
>    Passive (developer watches, doesn't do), but zero friction.
>    (human: ~1 day / CC: ~1 hour). Examples: Vercel's homepage deploy animation.
>
> D) **Guided tutorial with the developer's own data** -- step-by-step with their
>    project. Deepest engagement but longest time-to-magic.
>    (human: ~1 week / CC: ~2 hours). Examples: Stripe's interactive onboarding.
>
> E) Something else -- describe what you have in mind.
>
> RECOMMENDATION: [A/B/C/D] because for [persona], [reason]. Your competitor
> [name] uses [their approach]."

Stop. Track the chosen delivery vehicle through scoring passes.

### 0E. Mode Selection

AskUserQuestion:

> "How deep should this DX review go?
>
> A) **DX EXPANSION** -- Your developer experience could be a competitive
>    advantage. I'll propose ambitious DX improvements beyond what the plan
>    covers. Every expansion is opt-in via individual questions. I'll push hard.
>
> B) **DX POLISH** -- The plan's DX scope is right. I'll make every touchpoint
>    bulletproof: error messages, docs, CLI help, getting started. No scope
>    additions, maximum rigor. (recommended for most reviews)
>
> C) **DX TRIAGE** -- Focus only on the critical DX gaps that would block
>    adoption. Fast, surgical, for plans that need to ship soon.
>
> RECOMMENDATION: [mode] because [one-line reason based on plan scope and product
> maturity]."

Context defaults:

- New developer-facing product: DX EXPANSION.
- Enhancement to existing product: DX POLISH.
- Bug fix or urgent ship: DX TRIAGE.

Once selected, commit fully. Do not silently drift to another mode. Stop until
the user responds.

### 0F. Developer Journey Trace with Friction-Point Questions

Replace a static journey map with an interactive, evidence-grounded walkthrough.
For each journey stage, trace the actual experience and ask about each friction
point individually.

For each stage (Discover, Install, Hello World, Real Usage, Debug, Upgrade):

1. Trace the actual path by reading README, docs, package.json, CLI help, or
   whatever the developer encounters. Reference specific files and line numbers.
2. Identify friction points with evidence. Not "installation might be hard" but
   "Step 3 requires Docker, but nothing checks for Docker or tells the developer
   to install it. A [persona] without Docker will see [specific error]."
3. AskUserQuestion per friction point. One question per friction point; never
   batch multiple friction points.

Use this shape:

> "Journey Stage: INSTALL
>
> I traced the installation path. Your README says:
> [actual install instructions]
>
> Friction point: [specific issue with evidence]
>
> A) Fix in plan -- [specific fix]
> B) [Alternative approach]
> C) Document the requirement prominently
> D) Acceptable friction -- skip"

Mode behavior:

- DX TRIAGE: trace Install and Hello World only.
- DX POLISH: trace all stages.
- DX EXPANSION: trace all stages and ask what would make each best-in-class.

After resolving friction points, produce the journey map:

```text
STAGE           | DEVELOPER DOES              | FRICTION POINTS      | STATUS
----------------|-----------------------------|----------------------|--------
1. Discover     | [action]                    | [resolved/deferred]  | [fixed/ok/deferred]
2. Install      | [action]                    | [resolved/deferred]  | [fixed/ok/deferred]
3. Hello World  | [action]                    | [resolved/deferred]  | [fixed/ok/deferred]
4. Real Usage   | [action]                    | [resolved/deferred]  | [fixed/ok/deferred]
5. Debug        | [action]                    | [resolved/deferred]  | [fixed/ok/deferred]
6. Upgrade      | [action]                    | [resolved/deferred]  | [fixed/ok/deferred]
```

### 0G. First-Time Developer Roleplay

Using the persona from 0A and journey trace from 0F, write a structured
"confusion report" from a first-time developer's perspective. Include timestamps
to simulate real time passing.

```text
FIRST-TIME DEVELOPER REPORT
============================
Persona: [from 0A]
Attempting: [product] getting started

CONFUSION LOG:
T+0:00  [What they do first. What they see.]
T+0:30  [Next action. What surprised or confused them.]
T+1:00  [What they tried. What happened.]
T+2:00  [Where they got stuck or succeeded.]
T+3:00  [Final state: gave up / succeeded / asked for help]
```

Ground this in actual docs and code from the audit. Reference specific README
headings, error messages, and file paths.

AskUserQuestion:

> "I roleplayed as your [persona] developer attempting the getting started flow.
> Here's what confused me:
>
> [confusion report]
>
> Which of these should we address in the plan?
>
> A) All of them -- fix every confusion point
> B) Let me pick which ones matter
> C) The critical ones (#[N], #[N]) -- skip the rest
> D) This is unrealistic -- our developers already know [context]"

Stop. Do not proceed until the user responds.
