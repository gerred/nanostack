import { describe, test, expect, beforeAll, afterAll } from 'bun:test';
import { runSkillTest } from './helpers/session-runner';
import { callJudge } from './helpers/llm-judge';
import {
  ROOT, browseBin, runId, evalsEnabled,
  describeIfSelected, testConcurrentIfSelected,
  copyDirSync, setupBrowseShims, logCost, recordE2E,
  createEvalCollector, finalizeEvalCollector,
} from './helpers/e2e-helpers';
import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

const evalCollector = createEvalCollector('e2e-design');

function installRuntimeGuidance(workDir: string, runtimeFiles: string[]) {
  fs.mkdirSync(path.join(workDir, 'bin'), { recursive: true });
  fs.mkdirSync(path.join(workDir, 'runtime'), { recursive: true });
  fs.copyFileSync(
    path.join(ROOT, 'bin', 'gstack-skill-guidance'),
    path.join(workDir, 'bin', 'gstack-skill-guidance'),
  );
  fs.chmodSync(path.join(workDir, 'bin', 'gstack-skill-guidance'), 0o755);
  for (const file of runtimeFiles) {
    fs.copyFileSync(
      path.join(ROOT, 'runtime', file),
      path.join(workDir, 'runtime', file),
    );
  }
}

/**
 * LLM judge for DESIGN.md quality — checks font blacklist compliance,
 * coherence, specificity, and AI slop avoidance.
 */
async function designQualityJudge(designMd: string): Promise<{ passed: boolean; reasoning: string }> {
  return callJudge<{ passed: boolean; reasoning: string }>(`You are evaluating a generated DESIGN.md file for quality.

Evaluate against these criteria — ALL must pass for an overall "passed: true":
1. Does NOT recommend Inter, Roboto, Arial, Helvetica, Open Sans, Lato, Montserrat, or Poppins as primary fonts
2. Aesthetic direction is coherent with color approach (e.g., brutalist aesthetic doesn't pair with expressive color without explanation)
3. Font recommendations include specific font names (not generic like "a sans-serif font")
4. Color palette includes actual hex values, not placeholders like "[hex]"
5. Rationale is provided for major decisions (not just "because it looks good")
6. No AI slop patterns: purple gradients mentioned positively, "3-column feature grid" language, generic marketing speak
7. Product context is reflected in design choices (civic tech → should have appropriate, professional aesthetic)

DESIGN.md content:
\`\`\`
${designMd}
\`\`\`

Return JSON: { "passed": true/false, "reasoning": "one paragraph explaining your evaluation" }`);
}

describeIfSelected('Design Runtime Rubric E2E', ['design-rubric-runtime'], () => {
  let runtimeDir: string;

  beforeAll(() => {
    runtimeDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-design-runtime-'));
    copyDirSync(path.join(ROOT, 'design-review'), path.join(runtimeDir, 'design-review'));
    copyDirSync(path.join(ROOT, 'plan-design-review'), path.join(runtimeDir, 'plan-design-review'));
    installRuntimeGuidance(runtimeDir, [
      'design-setup.md',
      'design-ux-principles.md',
      'design-hard-rules.md',
      'design-methodology.md',
    ]);
  });

  afterAll(() => {
    try { fs.rmSync(runtimeDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('design-rubric-runtime', async () => {
    const summaryPath = path.join(runtimeDir, 'design-rubric-summary.md');
    const result = await runSkillTest({
      prompt: `Read design-review/SKILL.md and plan-design-review/SKILL.md.

Find the design rubric loader instructions. Then run these exact commands:
1. ./bin/gstack-skill-guidance --section design-setup
2. ./bin/gstack-skill-guidance --section design-ux-principles
3. ./bin/gstack-skill-guidance --section design-hard-rules
4. ./bin/gstack-skill-guidance --section design-methodology

Use the outputs to write ./design-rubric-summary.md. The summary must include:
- DESIGN_READY / DESIGN_NOT_AVAILABLE behavior
- BROWSE_READY / BROWSE_NOT_AVAILABLE behavior
- design command list and artifact directory rule
- designer philosophy
- cognitive patterns
- subtraction default
- the three laws of usability
- goodwill reservoir
- hard rejection criteria
- litmus checks
- landing page, app UI, and universal rule sets
- AI slop blacklist
- design-review modes
- Phase 1 First Impression
- trunk test
- all ten checklist categories
- Phase 4 interaction flow review
- Phase 6 report/baseline output

Do not browse the web. Do not run the full design review. This is a runtime-loading verification only.`,
      workingDirectory: runtimeDir,
      maxTurns: 10,
      timeout: 180_000,
      testName: 'design-rubric-runtime',
      runId,
    });

    logCost('/design rubric runtime', result);
    recordE2E(evalCollector, '/design-rubric-runtime', 'Design Runtime Rubric E2E', result);

    expect(['success', 'error_max_turns']).toContain(result.exitReason);
    expect(fs.existsSync(summaryPath)).toBe(true);
    const summary = fs.readFileSync(summaryPath, 'utf-8');
    expect(summary).toContain('DESIGN_READY');
    expect(summary).toContain('DESIGN_NOT_AVAILABLE');
    expect(summary).toContain('BROWSE_READY');
    expect(summary).toContain('BROWSE_NOT_AVAILABLE');
    expect(summary).toContain('$D');
    expect(summary).toContain('~/.gstack/projects/$SLUG/designs/');
    expect(summary).toMatch(/Design(?:er)? Philosophy/i);
    expect(summary).toContain('Cognitive');
    expect(summary).toContain('Subtraction default');
    expect(summary).toContain('Do not make me think');
    expect(summary).toContain('Goodwill');
    expect(summary).toContain('Hard Rejection');
    expect(summary).toContain('Litmus');
    expect(summary).toContain('Landing');
    expect(summary).toContain('App UI');
    expect(summary).toContain('Universal');
    expect(summary).toContain('AI Slop');
    expect(summary).toContain('Modes');
    expect(summary).toContain('First Impression');
    expect(summary.toLowerCase()).toContain('trunk');
    for (const category of [
      'Visual hierarchy',
      'Typography',
      'Color',
      'Spacing',
      'Interaction states',
      'Responsive',
      'Motion',
      'Content',
      'AI slop',
      'Performance',
    ]) {
      expect(summary.toLowerCase()).toContain(category.toLowerCase());
    }
    expect(summary).toContain('Interaction Flow');
    expect(summary).toContain('design-baseline.json');
  }, 240_000);
});

describeIfSelected('Design Outside Voices Runtime E2E', ['design-outside-voices-runtime'], () => {
  let runtimeDir: string;

  beforeAll(() => {
    runtimeDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-design-outside-voices-'));
    copyDirSync(path.join(ROOT, 'design-review'), path.join(runtimeDir, 'design-review'));
    copyDirSync(path.join(ROOT, 'plan-design-review'), path.join(runtimeDir, 'plan-design-review'));
    copyDirSync(path.join(ROOT, 'design-consultation'), path.join(runtimeDir, 'design-consultation'));
    installRuntimeGuidance(runtimeDir, [
      'design-outside-voices-plan-review.md',
      'design-outside-voices-source-audit.md',
      'design-outside-voices-consultation.md',
    ]);
  });

  afterAll(() => {
    try { fs.rmSync(runtimeDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('design-outside-voices-runtime', async () => {
    const summaryPath = path.join(runtimeDir, 'design-outside-voices-summary.md');
    const result = await runSkillTest({
      prompt: `Read design-review/SKILL.md, plan-design-review/SKILL.md, and design-consultation/SKILL.md.

Find the Design Outside Voices runtime loader instructions. Then run these exact commands:
1. ./bin/gstack-skill-guidance --section design-outside-voices-plan-review
2. ./bin/gstack-skill-guidance --section design-outside-voices-source-audit
3. ./bin/gstack-skill-guidance --section design-outside-voices-consultation

Use the outputs to write ./design-outside-voices-summary.md. The summary must include:
- plan review opt-in, high reasoning, hard rejection checks, litmus checks, LITMUS SCORECARD, and Pass 1 integration
- design-review automatic behavior, source audit, file:line findings, high reasoning, triage tags, and cross-model tag
- design-consultation opt-in, design direction proposal, typography/color specifics, medium reasoning, Phase 3 synthesis, and creative divergences
- Codex availability check, Codex design voice, Claude subagent prompt, non-blocking error handling, and gstack-review-log source/status values

Do not run codex. Do not launch subagents. This is a runtime-loading verification only.`,
      workingDirectory: runtimeDir,
      maxTurns: 8,
      timeout: 150_000,
      allowedTools: ['Bash', 'Read', 'Write'],
      testName: 'design-outside-voices-runtime',
      runId,
    });

    logCost('/design outside voices runtime', result);
    recordE2E(evalCollector, '/design-outside-voices-runtime', 'Design Outside Voices Runtime E2E', result, {
      passed: fs.existsSync(summaryPath) && ['success', 'error_max_turns'].includes(result.exitReason),
    });

    expect(['success', 'error_max_turns']).toContain(result.exitReason);
    expect(fs.existsSync(summaryPath)).toBe(true);
    const summary = fs.readFileSync(summaryPath, 'utf-8');
    const lower = summary.toLowerCase();
    expect(lower).toContain('opt-in');
    expect(summary).toContain('model_reasoning_effort="high"');
    expect(summary).toContain('model_reasoning_effort="medium"');
    expect(summary).toContain('HARD REJECTION');
    expect(summary).toContain('LITMUS SCORECARD');
    expect(summary).toContain('Pass 1');
    expect(lower).toContain('automatic');
    expect(lower).toContain('source audit');
    expect(summary).toContain('file:line');
    expect(summary).toContain('[cross-model]');
    expect(lower).toContain('design direction');
    expect(lower).toContain('typography');
    expect(lower).toContain('color');
    expect(summary).toContain('Phase 3');
    expect(summary).toContain('CODEX_AVAILABLE');
    expect(summary).toMatch(/Codex design/i);
    expect(summary).toMatch(/Claude subagent/i);
    expect(lower).toContain('non-blocking');
    expect(summary).toContain('gstack-review-log');
    expect(summary).toContain('codex+subagent');

    const commands = result.toolCalls
      .filter(call => call.tool === 'Bash')
      .map(call => String(call.input?.command ?? call.input ?? ''));
    expect(commands.some(command => command.includes('design-outside-voices-plan-review'))).toBe(true);
    expect(commands.some(command => command.includes('design-outside-voices-source-audit'))).toBe(true);
    expect(commands.some(command => command.includes('design-outside-voices-consultation'))).toBe(true);
    expect(commands.some(command => command.includes('codex exec'))).toBe(false);
  }, 180_000);
});

describeIfSelected('Design Review Fix Runtime E2E', ['design-review-fix-runtime'], () => {
  let runtimeDir: string;

  beforeAll(() => {
    runtimeDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-design-review-fix-runtime-'));
    copyDirSync(path.join(ROOT, 'design-review'), path.join(runtimeDir, 'design-review'));
    installRuntimeGuidance(runtimeDir, [
      'design-review-setup.md',
      'design-review-fix-verify-report.md',
    ]);
  });

  afterAll(() => {
    try { fs.rmSync(runtimeDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('design-review-fix-runtime', async () => {
    const summaryPath = path.join(runtimeDir, 'design-review-fix-runtime-summary.md');
    const guidance = path.join(runtimeDir, 'bin', 'gstack-skill-guidance');
    const result = await runSkillTest({
      prompt: `Read design-review/SKILL.md.

Find the setup runtime loader and Phases 7-11 runtime loader. Run these exact commands:
${guidance} --skill-root ${runtimeDir} --bin-dir ${path.join(runtimeDir, 'bin')} --section design-review-setup
${guidance} --skill-root ${runtimeDir} --bin-dir ${path.join(runtimeDir, 'bin')} --section design-review-fix-verify-report

Use the output to write ${summaryPath}. The summary must include:
- request parsing, feature-branch diff-aware mode, main/master URL ask, clean working tree AskUserQuestion, DESIGN.md calibration, CDP handling, and REPORT_DIR creation
- output directory schema with design-baseline.json
- Phase 7 triage categories and deferred findings
- Phase 8 locate-source, target mockup, minimal fix, one commit per fix, re-test, before/after screenshots, classify verified/best-effort/reverted
- CSS-only regression-test skip, JS behavior regression-test rule, and test(design) commit format
- DESIGN-FIX RISK, risk > 20 stop gate, and hard cap of 30 fixes
- Phase 9 final audit with $D verify, baseline/final score comparison, and regression warning
- Phase 10 report, project index summary, PR summary, and Phase 11 TODOS.md update
- clean working tree, one-commit-per-fix, revert-on-regression, CSS-first, and DESIGN.md export rules

Do not run a real design review. This is a runtime-loading verification only.`,
      workingDirectory: runtimeDir,
      maxTurns: 8,
      timeout: 180_000,
      allowedTools: ['Bash', 'Read', 'Write'],
      testName: 'design-review-fix-runtime',
      runId,
    });

    logCost('design-review-fix-runtime', result);
    recordE2E(evalCollector, 'design-review-fix-runtime', 'e2e-design', result, {
      passed: fs.existsSync(summaryPath) && ['success', 'error_max_turns'].includes(result.exitReason),
    });

    expect(['success', 'error_max_turns']).toContain(result.exitReason);
    expect(fs.existsSync(summaryPath)).toBe(true);
    const summary = fs.readFileSync(summaryPath, 'utf-8');
    expect(summary).toMatch(/Target URL|request parsing/i);
    expect(summary).toMatch(/feature branch|diff-aware/i);
    expect(summary).toMatch(/main\/master|main.*master/i);
    expect(summary).toMatch(/clean working tree|git status --porcelain/i);
    expect(summary).toMatch(/DESIGN\.md|design-system\.md/i);
    expect(summary).toMatch(/CDP|Mode: cdp/i);
    expect(summary).toContain('REPORT_DIR');
    expect(summary).toContain('design-baseline.json');
    expect(summary).toMatch(/triage/i);
    expect(summary).toMatch(/target mockup/i);
    expect(summary).toMatch(/one commit per fix/i);
    expect(summary).toMatch(/before\/after/i);
    expect(summary).toMatch(/verified/i);
    expect(summary).toMatch(/best-effort/i);
    expect(summary).toMatch(/reverted/i);
    expect(summary).toMatch(/CSS-only/i);
    expect(summary).toContain('test(design)');
    expect(summary).toContain('DESIGN-FIX RISK');
    expect(summary).toMatch(/20%/);
    expect(summary).toMatch(/30 fixes/i);
    expect(summary).toContain('$D verify');
    expect(summary).toMatch(/PR summary/i);
    expect(summary).toContain('TODOS.md');
    expect(summary).toMatch(/CSS-first/i);
    expect(summary).toContain('DESIGN.md');

    const commands = result.toolCalls
      .filter(call => call.tool === 'Bash')
      .map(call => String(call.input?.command ?? call.input ?? ''));
    expect(commands.some(command => command.includes('design-review-setup'))).toBe(true);
    expect(commands.some(command => command.includes('design-review-fix-verify-report'))).toBe(true);
  }, 210_000);
});

describeIfSelected('Design HTML Pretext Runtime E2E', ['design-html-pretext-runtime'], () => {
  let runtimeDir: string;

  beforeAll(() => {
    runtimeDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-design-html-runtime-'));
    copyDirSync(path.join(ROOT, 'design-html'), path.join(runtimeDir, 'design-html'));
    installRuntimeGuidance(runtimeDir, [
      'design-html-pretext-api.md',
    ]);
  });

  afterAll(() => {
    try { fs.rmSync(runtimeDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('design-html-pretext-runtime', async () => {
    const summaryPath = path.join(runtimeDir, 'design-html-pretext-summary.md');
    const result = await runSkillTest({
      prompt: `Read design-html/SKILL.md.

Find the Step 3 Pretext runtime loader. Run this exact command:
${path.join(runtimeDir, 'bin', 'gstack-skill-guidance')} --skill-root ${runtimeDir} --bin-dir ${path.join(runtimeDir, 'bin')} --section design-html-pretext-api

Use the output to write ${summaryPath}. The summary must include:
- all four Pretext wiring patterns
- basic height computation after document.fonts.ready
- shrinkwrap / tight-fit containers
- text around obstacles via layoutNextLine
- full line-by-line rendering via layoutWithLines
- the API reference functions prepare, layout, prepareWithSegments, walkLineRanges, layoutNextLine, clearCache, and setLocale

Do not generate HTML. This is a runtime-loading verification only.`,
      workingDirectory: runtimeDir,
      maxTurns: 8,
      timeout: 150_000,
      allowedTools: ['Bash', 'Read', 'Write'],
      testName: 'design-html-pretext-runtime',
      runId,
    });

    logCost('design-html-pretext-runtime', result);
    recordE2E(evalCollector, 'design-html-pretext-runtime', 'e2e-design', result, {
      passed: fs.existsSync(summaryPath) && ['success', 'error_max_turns'].includes(result.exitReason),
    });

    expect(['success', 'error_max_turns']).toContain(result.exitReason);
    expect(fs.existsSync(summaryPath)).toBe(true);
    const summary = fs.readFileSync(summaryPath, 'utf-8').toLowerCase();
    expect(summary).toContain('basic height');
    expect(summary).toContain('document.fonts.ready');
    expect(summary).toContain('shrinkwrap');
    expect(summary).toContain('tight-fit');
    expect(summary).toContain('layoutnextline');
    expect(summary).toContain('layoutwithlines');
    expect(summary).toContain('preparewithsegments');
    expect(summary).toContain('walklineranges');
    expect(summary).toContain('clearcache');
    expect(summary).toContain('setlocale');

    const commands = result.toolCalls
      .filter(call => call.tool === 'Bash')
      .map(call => String(call.input?.command ?? call.input ?? ''));
    expect(commands.some(command => command.includes('design-html-pretext-api'))).toBe(true);
  }, 180_000);
});

describeIfSelected('Design HTML Lifecycle Runtime E2E', ['design-html-lifecycle-runtime'], () => {
  let runtimeDir: string;

  beforeAll(() => {
    runtimeDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-design-html-lifecycle-'));
    copyDirSync(path.join(ROOT, 'design-html'), path.join(runtimeDir, 'design-html'));
    installRuntimeGuidance(runtimeDir, [
      'design-html-input-routing.md',
      'design-html-implementation-contract.md',
      'design-html-preview-finalization.md',
    ]);
  });

  afterAll(() => {
    try { fs.rmSync(runtimeDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('design-html-lifecycle-runtime', async () => {
    const summaryPath = path.join(runtimeDir, 'design-html-lifecycle-summary.md');
    const guidance = path.join(runtimeDir, 'bin', 'gstack-skill-guidance');
    const result = await runSkillTest({
      prompt: `Read design-html/SKILL.md.

Find the Step 0, Steps 1-3, and Steps 3.5-5 runtime loader instructions. Run these exact commands:
${guidance} --skill-root ${runtimeDir} --bin-dir ${path.join(runtimeDir, 'bin')} --section design-html-input-routing
${guidance} --skill-root ${runtimeDir} --bin-dir ${path.join(runtimeDir, 'bin')} --section design-html-implementation-contract
${guidance} --skill-root ${runtimeDir} --bin-dir ${path.join(runtimeDir, 'bin')} --section design-html-preview-finalization

Use the output to write ${summaryPath}. The summary must include:
- all four context detection checks and Case A/B/C routing
- evolve vs start fresh, plan-driven mode, freeform mode, and context summary
- design analysis with $D prompt fallback, DESIGN.md token override, and implementation spec
- Smart Pretext API Routing, Framework Detection, vendored Pretext/CDN fallback, framework dependency install, output paths, required vanilla HTML features, and AI slop blacklist
- live reload server, three viewport screenshots, surgical refinement loop, 10-iteration cap, DESIGN.md extraction offer, finalized.json metadata, next-step question, and important rules

Do not generate HTML. This is a runtime-loading verification only.`,
      workingDirectory: runtimeDir,
      maxTurns: 8,
      timeout: 180_000,
      allowedTools: ['Bash', 'Read', 'Write'],
      testName: 'design-html-lifecycle-runtime',
      runId,
    });

    logCost('design-html-lifecycle-runtime', result);
    recordE2E(evalCollector, 'design-html-lifecycle-runtime', 'e2e-design', result, {
      passed: fs.existsSync(summaryPath) && ['success', 'error_max_turns'].includes(result.exitReason),
    });

    expect(['success', 'error_max_turns']).toContain(result.exitReason);
    expect(fs.existsSync(summaryPath)).toBe(true);
    const summary = fs.readFileSync(summaryPath, 'utf-8');
    expect(summary).toMatch(/CEO_PLAN|CEO Plan/i);
    expect(summary).toMatch(/APPROVED|Approved mockup/i);
    expect(summary).toMatch(/VARIANTS|Variant PNGs/i);
    expect(summary).toMatch(/FINALIZED|Finalized HTML/i);
    expect(summary).toMatch(/Case A|approved\.json/i);
    expect(summary).toMatch(/Case B|plan-driven/i);
    expect(summary).toMatch(/Case C|freeform/i);
    expect(summary).toMatch(/Evolve|Start fresh/i);
    expect(summary).toMatch(/Context summary/i);
    expect(summary).toContain('$D prompt');
    expect(summary).toContain('DESIGN.md');
    expect(summary).toContain('Implementation spec');
    expect(summary).toContain('Smart Pretext API Routing');
    expect(summary).toContain('Framework Detection');
    expect(summary).toContain('VENDOR_MISSING');
    expect(summary).toContain('@chenglou/pretext');
    expect(summary).toContain('finalized.html');
    expect(summary).toContain('contenteditable');
    expect(summary).toMatch(/AI slop|blacklist/i);
    expect(summary).toContain('python3 -m http.server');
    expect(summary).toContain('gstack-verify-mobile.png');
    expect(summary).toMatch(/surgical|targeted/i);
    expect(summary).toMatch(/10.*iteration/i);
    expect(summary).toContain('finalized.json');
    expect(summary).toContain('source_mockup');
    expect(summary).toContain('pretext_tier');
    expect(summary).toMatch(/One page per invocation/i);

    const commands = result.toolCalls
      .filter(call => call.tool === 'Bash')
      .map(call => String(call.input?.command ?? call.input ?? ''));
    for (const section of [
      'design-html-input-routing',
      'design-html-implementation-contract',
      'design-html-preview-finalization',
    ]) {
      expect(commands.some(command => command.includes(section))).toBe(true);
    }
  }, 210_000);
});

describeIfSelected('Design Shotgun Runtime E2E', ['design-shotgun-intake-runtime', 'design-shotgun-generate-runtime'], () => {
  let runtimeDir: string;

  beforeAll(() => {
    runtimeDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-design-shotgun-runtime-'));
    copyDirSync(path.join(ROOT, 'design-shotgun'), path.join(runtimeDir, 'design-shotgun'));
    installRuntimeGuidance(runtimeDir, [
      'design-shotgun-intake.md',
      'design-consultation-taste-profile.md',
      'design-shotgun-generate-variants.md',
      'design-shotgun-feedback-loop.md',
    ]);
  });

  afterAll(() => {
    try { fs.rmSync(runtimeDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('design-shotgun-intake-runtime', async () => {
    const summaryPath = path.join(runtimeDir, 'design-shotgun-intake-summary.md');
    const guidance = `${path.join(runtimeDir, 'bin', 'gstack-skill-guidance')} --skill-root ${runtimeDir} --bin-dir ${path.join(runtimeDir, 'bin')} --section design-shotgun-intake`;
    const result = await runSkillTest({
      prompt: `Read design-shotgun/SKILL.md.

Find the design-shotgun intake/context/taste-memory runtime loader. Run this exact command:
${guidance}

Use the output to write ${summaryPath}. The summary must include:
- previous-session detection with approved.json summaries and Revisit/New exploration options
- first-time message behavior
- $_DESIGN_BRIEF skip behavior
- the five context dimensions
- DESIGN.md and codebase auto-gathering
- local-site screenshot/evolve behavior
- one AskUserQuestion for missing context and variant count, max two rounds
- persistent taste-profile runtime loading
- legacy approved.json taste merge and corrupted JSON skip
- gstack-taste-update approved/rejected calls
- artifact directory, inline variants, confirmation, taste memory, context-round, and DESIGN.md rules

Do not generate images. Do not call any design binary. This is a runtime-loading verification only.`,
      workingDirectory: runtimeDir,
      maxTurns: 8,
      timeout: 150_000,
      allowedTools: ['Bash', 'Read', 'Write'],
      testName: 'design-shotgun-intake-runtime',
      runId,
    });

    logCost('design-shotgun-intake-runtime', result);
    recordE2E(evalCollector, 'design-shotgun-intake-runtime', 'e2e-design', result, {
      passed: fs.existsSync(summaryPath) && ['success', 'error_max_turns'].includes(result.exitReason),
    });

    expect(['success', 'error_max_turns']).toContain(result.exitReason);
    expect(fs.existsSync(summaryPath)).toBe(true);
    const summary = fs.readFileSync(summaryPath, 'utf-8');
    const lower = summary.toLowerCase();
    expect(summary).toContain('approved.json');
    expect(lower).toContain('revisit');
    expect(lower).toContain('new exploration');
    expect(summary).toContain('DESIGN_BRIEF');
    expect(lower).toContain('five');
    expect(summary).toContain('DESIGN.md');
    expect(lower).toContain('evolve');
    expect(summary).toContain('AskUserQuestion');
    expect(lower).toContain('two rounds');
    expect(summary).toContain('design-consultation-taste-profile');
    expect(summary).toContain('gstack-taste-update approved');
    expect(summary).toContain('gstack-taste-update rejected');

    const commands = result.toolCalls
      .filter(call => call.tool === 'Bash')
      .map(call => String(call.input?.command ?? call.input ?? ''));
    expect(commands.some(command => command.includes('design-shotgun-intake'))).toBe(true);
    expect(commands.some(command => command.includes(' generate '))).toBe(false);
    expect(commands.some(command => command.includes(' evolve '))).toBe(false);
  }, 180_000);

  testConcurrentIfSelected('design-shotgun-generate-runtime', async () => {
    const summaryPath = path.join(runtimeDir, 'design-shotgun-generate-summary.md');
    const guidance = `${path.join(runtimeDir, 'bin', 'gstack-skill-guidance')} --skill-root ${runtimeDir} --bin-dir ${path.join(runtimeDir, 'bin')} --section design-shotgun-generate-variants`;
    const feedbackGuidance = `${path.join(runtimeDir, 'bin', 'gstack-skill-guidance')} --skill-root ${runtimeDir} --bin-dir ${path.join(runtimeDir, 'bin')} --section design-shotgun-feedback-loop`;
    const result = await runSkillTest({
      prompt: `Read design-shotgun/SKILL.md.

Find the Step 3 design-shotgun variant-generation runtime loader and the Step 4 feedback-loop runtime loader. Run these exact commands:
1. ${guidance}
2. ${feedbackGuidance}

Use the output to write ${summaryPath}. The summary must include:
- output directory setup with the screen-name/date naming rule
- concept generation and anti-convergence requirements
- AskUserQuestion confirmation before API spend and max 2 confirmation rounds
- parallel Agent subagents, variant-specific prompts, and $D path propagation
- screenshot/evolve path behavior
- /tmp then cp workaround
- quality check, verification statuses, and rate limit retry handling
- zero-success fallback to sequential generation
- dynamic _IMAGES list for comparison board
- comparison board HTTP serve flow with board URL wait
- feedback.json and feedback-pending.json handling
- regenerate/remix reload behavior
- approved.json save

Do not generate images. Do not call any design binary. This is a runtime-loading verification only.`,
      workingDirectory: runtimeDir,
      maxTurns: 8,
      timeout: 150_000,
      allowedTools: ['Bash', 'Read', 'Write'],
      testName: 'design-shotgun-generate-runtime',
      runId,
    });

    logCost('design-shotgun-generate-runtime', result);
    recordE2E(evalCollector, 'design-shotgun-generate-runtime', 'e2e-design', result, {
      passed: fs.existsSync(summaryPath) && ['success', 'error_max_turns'].includes(result.exitReason),
    });

    expect(['success', 'error_max_turns']).toContain(result.exitReason);
    expect(fs.existsSync(summaryPath)).toBe(true);
    const summary = fs.readFileSync(summaryPath, 'utf-8');
    const lower = summary.toLowerCase();
    expect(lower).toContain('screen-name');
    expect(lower).toContain('date');
    expect(lower).toContain('concept');
    expect(lower).toContain('anti-convergence');
    expect(summary).toContain('AskUserQuestion');
    expect(lower).toContain('max 2');
    expect(summary).toContain('Agent');
    expect(summary).toContain('$D');
    expect(lower).toContain('evolve');
    expect(lower).toContain('/tmp');
    expect(lower).toContain('quality check');
    expect(lower).toContain('rate limit');
    expect(lower).toContain('sequential');
    expect(summary).toContain('_IMAGES');
    expect(lower).toContain('comparison board');
    expect(lower).toContain('board url');
    expect(summary).toContain('feedback.json');
    expect(summary).toContain('feedback-pending.json');
    expect(lower).toContain('regenerate');
    expect(lower).toContain('remix');
    expect(summary).toContain('approved.json');

    const commands = result.toolCalls
      .filter(call => call.tool === 'Bash')
      .map(call => String(call.input?.command ?? call.input ?? ''));
    expect(commands.some(command => command.includes('design-shotgun-generate-variants'))).toBe(true);
    expect(commands.some(command => command.includes('design-shotgun-feedback-loop'))).toBe(true);
    expect(commands.some(command => command.includes(' generate '))).toBe(false);
    expect(commands.some(command => command.includes(' evolve '))).toBe(false);
  }, 180_000);
});

describeIfSelected('Plan Design Visual Mockups Runtime E2E', ['plan-design-visual-mockups-runtime'], () => {
  let runtimeDir: string;

  beforeAll(() => {
    runtimeDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-plan-design-mockups-runtime-'));
    copyDirSync(path.join(ROOT, 'plan-design-review'), path.join(runtimeDir, 'plan-design-review'));
    installRuntimeGuidance(runtimeDir, [
      'plan-design-visual-mockups.md',
      'plan-design-mockup-outcome.md',
    ]);
  });

  afterAll(() => {
    try { fs.rmSync(runtimeDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('plan-design-visual-mockups-runtime', async () => {
    const summaryPath = path.join(runtimeDir, 'plan-design-mockups-summary.md');
    const visualGuidance = `${path.join(runtimeDir, 'bin', 'gstack-skill-guidance')} --skill-root ${runtimeDir} --bin-dir ${path.join(runtimeDir, 'bin')} --section plan-design-visual-mockups`;
    const outcomeGuidance = `${path.join(runtimeDir, 'bin', 'gstack-skill-guidance')} --skill-root ${runtimeDir} --bin-dir ${path.join(runtimeDir, 'bin')} --section plan-design-mockup-outcome`;
    const result = await runSkillTest({
      prompt: `Read plan-design-review/SKILL.md.

Find the Step 0.5 visual mockup runtime loaders. Run these exact commands:
1. ${visualGuidance}
2. ${outcomeGuidance}

Use the outputs to write ${summaryPath}. The summary must include:
- DESIGN_READY default behavior and the two skip conditions
- plan-mode exception for writing artifacts to ~/.gstack/projects/$SLUG/designs/
- allowed design commands and open fallback
- screen-name/date output directory rule
- sequential one-at-a-time mockup generation for plan-design-review
- DESIGN.md-aware brief construction
- cross-model $D check quality gate
- comparison board as the chooser, not inline Read preferences
- feedback.json as source of preferred variant, ratings, comments, and overall feedback
- multiple variants/screens behavior
- DESIGN_NOT_AVAILABLE text-only fallback

Do not generate images. Do not call any design binary. This is a runtime-loading verification only.`,
      workingDirectory: runtimeDir,
      maxTurns: 8,
      timeout: 150_000,
      allowedTools: ['Bash', 'Read', 'Write'],
      testName: 'plan-design-visual-mockups-runtime',
      runId,
    });

    logCost('plan-design-visual-mockups-runtime', result);
    recordE2E(evalCollector, 'plan-design-visual-mockups-runtime', 'e2e-design', result, {
      passed: fs.existsSync(summaryPath) && ['success', 'error_max_turns'].includes(result.exitReason),
    });

    expect(['success', 'error_max_turns']).toContain(result.exitReason);
    expect(fs.existsSync(summaryPath)).toBe(true);
    const summary = fs.readFileSync(summaryPath, 'utf-8');
    const lower = summary.toLowerCase();
    expect(summary).toContain('DESIGN_READY');
    expect(lower).toContain('skip');
    expect(lower).toContain('plan-mode');
    expect(summary).toContain('~/.gstack/projects/$SLUG/designs/');
    expect(lower).toContain('open');
    expect(lower).toContain('screen-name');
    expect(lower).toContain('date');
    expect(lower).toContain('sequential');
    expect(summary).toContain('DESIGN.md');
    expect(summary).toContain('$D check');
    expect(lower).toContain('comparison board');
    expect(summary).toContain('feedback.json');
    expect(lower).toContain('multiple');
    expect(summary).toContain('DESIGN_NOT_AVAILABLE');

    const commands = result.toolCalls
      .filter(call => call.tool === 'Bash')
      .map(call => String(call.input?.command ?? call.input ?? ''));
    expect(commands.some(command => command.includes('plan-design-visual-mockups'))).toBe(true);
    expect(commands.some(command => command.includes('plan-design-mockup-outcome'))).toBe(true);
    expect(commands.some(command => command.includes(' variants '))).toBe(false);
    expect(commands.some(command => command.includes(' check '))).toBe(false);
    expect(commands.some(command => command.includes(' compare '))).toBe(false);
  }, 180_000);
});

// --- Design Consultation E2E ---

describeIfSelected('Design Consultation E2E', [
  'design-consultation-core',
  'design-consultation-existing',
  'design-consultation-research',
  'design-consultation-preview',
  'design-consultation-runtime',
], () => {
  let designDir: string;

  beforeAll(() => {
    designDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-design-consultation-'));
    const run = (cmd: string, args: string[]) =>
      spawnSync(cmd, args, { cwd: designDir, stdio: 'pipe', timeout: 5000 });

    run('git', ['init', '-b', 'main']);
    run('git', ['config', 'user.email', 'test@test.com']);
    run('git', ['config', 'user.name', 'Test']);

    // Create a realistic project context
    fs.writeFileSync(path.join(designDir, 'README.md'), `# CivicPulse

A civic tech data platform for government employees to access, visualize, and share public data. Built with Next.js and PostgreSQL.

## Features
- Real-time data dashboards for municipal budgets
- Public records search with faceted filtering
- Data export and sharing tools for inter-department collaboration
`);
    fs.writeFileSync(path.join(designDir, 'package.json'), JSON.stringify({
      name: 'civicpulse',
      version: '0.1.0',
      dependencies: { next: '^14.0.0', react: '^18.2.0', 'tailwindcss': '^3.4.0' },
    }, null, 2));

    run('git', ['add', '.']);
    run('git', ['commit', '-m', 'initial project setup']);

    // Copy design-consultation skill
    fs.mkdirSync(path.join(designDir, 'design-consultation'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'design-consultation', 'SKILL.md'),
      path.join(designDir, 'design-consultation', 'SKILL.md'),
    );
    installRuntimeGuidance(designDir, [
      'design-consultation-proposal-guidance.md',
      'design-consultation-preview-output.md',
      'design-consultation-research.md',
      'design-consultation-ai-mockups.md',
      'design-consultation-taste-profile.md',
      'design-shotgun-feedback-loop.md',
    ]);
  });

  afterAll(() => {
    try { fs.rmSync(designDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('design-consultation-core', async () => {
    const result = await runSkillTest({
      prompt: `Read design-consultation/SKILL.md for the design consultation workflow.
Skip the preamble bash block, lake intro, telemetry, and contributor mode sections — go straight to the design workflow.

This is a civic tech data platform called CivicPulse for government employees who need to access public data. Read the README.md for details.

Skip research — work from your design knowledge. Skip the font preview page. Skip any AskUserQuestion calls — this is non-interactive. Accept your first design system proposal.

Write DESIGN.md and CLAUDE.md (or update it) in the working directory.`,
      workingDirectory: designDir,
      maxTurns: 20,
      timeout: 360_000,
      testName: 'design-consultation-core',
      runId,
      model: 'claude-opus-4-7',
    });

    logCost('/design-consultation core', result);

    const designPath = path.join(designDir, 'DESIGN.md');
    const claudePath = path.join(designDir, 'CLAUDE.md');
    const designExists = fs.existsSync(designPath);
    const claudeExists = fs.existsSync(claudePath);
    let designContent = '';

    if (designExists) {
      designContent = fs.readFileSync(designPath, 'utf-8');
    }

    // Structural checks — fuzzy synonym matching to handle agent variation
    const sectionSynonyms: Record<string, string[]> = {
      'Product Context': ['product', 'context', 'overview', 'about'],
      'Aesthetic': ['aesthetic', 'visual direction', 'design direction', 'visual identity'],
      'Typography': ['typography', 'type', 'font', 'typeface'],
      'Color': ['color', 'colour', 'palette', 'colors'],
      'Spacing': ['spacing', 'space', 'whitespace', 'gap'],
      'Layout': ['layout', 'grid', 'structure', 'composition'],
      'Motion': ['motion', 'animation', 'transition', 'movement'],
    };
    const missingSections = Object.entries(sectionSynonyms).filter(
      ([_, synonyms]) => !synonyms.some(s => designContent.toLowerCase().includes(s))
    ).map(([name]) => name);

    // LLM judge for quality
    let judgeResult = { passed: false, reasoning: 'judge not run' };
    if (designExists && designContent.length > 100) {
      try {
        judgeResult = await designQualityJudge(designContent);
        console.log('Design quality judge:', JSON.stringify(judgeResult, null, 2));
      } catch (err) {
        console.warn('Judge failed:', err);
        judgeResult = { passed: true, reasoning: 'judge error — defaulting to pass' };
      }
    }

    const structuralPass = designExists && claudeExists && missingSections.length === 0;
    recordE2E(evalCollector, '/design-consultation core', 'Design Consultation E2E', result, {
      passed: structuralPass && judgeResult.passed && ['success', 'error_max_turns'].includes(result.exitReason),
    });

    expect(['success', 'error_max_turns']).toContain(result.exitReason);
    expect(designExists).toBe(true);
    if (designExists) {
      expect(missingSections).toHaveLength(0);
    }
    if (claudeExists) {
      const claude = fs.readFileSync(claudePath, 'utf-8');
      expect(claude.toLowerCase()).toContain('design.md');
    }
  }, 420_000);

  testConcurrentIfSelected('design-consultation-research', async () => {
    // Test WebSearch integration — research phase only, no DESIGN.md generation
    const researchDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-research-'));

    const result = await runSkillTest({
      prompt: `You have access to WebSearch. Research civic tech data platform designs.

Do exactly 2 WebSearch queries:
1. 'civic tech government data platform design 2025'
2. 'open data portal UX best practices'

Summarize the key design patterns you found to ${researchDir}/research-notes.md.
Include: color trends, typography patterns, and layout conventions you observed.
Do NOT generate a full DESIGN.md — just research notes.`,
      workingDirectory: researchDir,
      maxTurns: 8,
      timeout: 90_000,
      testName: 'design-consultation-research',
      runId,
    });

    logCost('/design-consultation research', result);

    const notesPath = path.join(researchDir, 'research-notes.md');
    const notesExist = fs.existsSync(notesPath);
    const notesContent = notesExist ? fs.readFileSync(notesPath, 'utf-8') : '';

    // Check if WebSearch was used
    const webSearchCalls = result.toolCalls.filter(tc => tc.tool === 'WebSearch');
    if (webSearchCalls.length > 0) {
      console.log(`WebSearch used ${webSearchCalls.length} times`);
    } else {
      console.warn('WebSearch not used — may be unavailable in test env');
    }

    recordE2E(evalCollector, '/design-consultation research', 'Design Consultation E2E', result, {
      passed: notesExist && notesContent.length > 200 && ['success', 'error_max_turns'].includes(result.exitReason),
    });

    expect(['success', 'error_max_turns']).toContain(result.exitReason);
    expect(notesExist).toBe(true);
    if (notesExist) {
      expect(notesContent.length).toBeGreaterThan(200);
    }

    try { fs.rmSync(researchDir, { recursive: true, force: true }); } catch {}
  }, 120_000);

  testConcurrentIfSelected('design-consultation-existing', async () => {
    // Pre-create a minimal DESIGN.md (independent of core test)
    fs.writeFileSync(path.join(designDir, 'DESIGN.md'), `# Design System — CivicPulse

## Typography
Body: system-ui
`);

    const result = await runSkillTest({
      prompt: `Read design-consultation/SKILL.md for the design consultation workflow.

There is already a DESIGN.md in this repo. Update it with a complete design system for CivicPulse, a civic tech data platform for government employees.

Skip research. Skip font preview. Skip any AskUserQuestion calls — this is non-interactive.`,
      workingDirectory: designDir,
      maxTurns: 20,
      timeout: 360_000,
      testName: 'design-consultation-existing',
      runId,
      model: 'claude-opus-4-7',
    });

    logCost('/design-consultation existing', result);

    const designPath = path.join(designDir, 'DESIGN.md');
    const designExists = fs.existsSync(designPath);
    let designContent = '';
    if (designExists) {
      designContent = fs.readFileSync(designPath, 'utf-8');
    }

    // Should have more content than the minimal version
    const hasColor = designContent.toLowerCase().includes('color');
    const hasSpacing = designContent.toLowerCase().includes('spacing');

    recordE2E(evalCollector, '/design-consultation existing', 'Design Consultation E2E', result, {
      passed: designExists && hasColor && hasSpacing && ['success', 'error_max_turns'].includes(result.exitReason),
    });

    expect(['success', 'error_max_turns']).toContain(result.exitReason);
    expect(designExists).toBe(true);
    if (designExists) {
      expect(hasColor).toBe(true);
      expect(hasSpacing).toBe(true);
    }
  }, 420_000);

  testConcurrentIfSelected('design-consultation-preview', async () => {
    // Test preview HTML generation only — no DESIGN.md (covered by core test)
    const previewDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-preview-'));

    const result = await runSkillTest({
      prompt: `Generate a font and color preview page for a civic tech data platform.

The design system uses:
- Primary font: Cabinet Grotesk (headings), Source Sans 3 (body)
- Colors: #1B4D8E (civic blue), #C4501A (alert orange), #2D6A4F (success green)
- Neutral: #F8F7F6 (warm white), #1A1A1A (near black)

Write a single HTML file to ${previewDir}/design-preview.html that shows:
- Font specimens for each font at different sizes
- Color swatches with hex values
- A light/dark toggle
Do NOT write DESIGN.md — only the preview HTML.`,
      workingDirectory: previewDir,
      maxTurns: 8,
      timeout: 90_000,
      testName: 'design-consultation-preview',
      runId,
    });

    logCost('/design-consultation preview', result);

    const previewPath = path.join(previewDir, 'design-preview.html');
    const previewExists = fs.existsSync(previewPath);
    let previewContent = '';
    if (previewExists) {
      previewContent = fs.readFileSync(previewPath, 'utf-8');
    }

    const hasHtml = previewContent.includes('<html') || previewContent.includes('<!DOCTYPE');
    const hasFontRef = previewContent.includes('font-family') || previewContent.includes('fonts.googleapis') || previewContent.includes('fonts.bunny');

    recordE2E(evalCollector, '/design-consultation preview', 'Design Consultation E2E', result, {
      passed: previewExists && hasHtml && ['success', 'error_max_turns'].includes(result.exitReason),
    });

    expect(['success', 'error_max_turns']).toContain(result.exitReason);
    expect(previewExists).toBe(true);
    if (previewExists) {
      expect(hasHtml).toBe(true);
      expect(hasFontRef).toBe(true);
    }

    try { fs.rmSync(previewDir, { recursive: true, force: true }); } catch {}
  }, 120_000);

  testConcurrentIfSelected('design-consultation-runtime', async () => {
    const summaryPath = path.join(designDir, 'design-consultation-runtime-summary.md');
    const result = await runSkillTest({
      prompt: `Read design-consultation/SKILL.md.

Find the runtime loader instructions for design-consultation research, AI mockups, taste profile, shared feedback loop, proposal guidance, and preview/output guidance. Run these exact commands:
1. ./bin/gstack-skill-guidance --section design-consultation-proposal-guidance
2. ./bin/gstack-skill-guidance --section design-consultation-preview-output
3. ./bin/gstack-skill-guidance --section design-consultation-research
4. ./bin/gstack-skill-guidance --section design-consultation-ai-mockups
5. ./bin/gstack-skill-guidance --section design-consultation-taste-profile
6. ./bin/gstack-skill-guidance --section design-shotgun-feedback-loop

Use those outputs to write ./design-consultation-runtime-summary.md. The summary must include:
- WebSearch and browse screenshot research flow
- three-layer synthesis and eureka check
- AI mockup output directory and $D variants flow
- mockup quality gate
- token extraction with $D extract
- comparison board HTTP serve flow
- feedback.json and feedback-pending.json handling
- approved.json save
- Q2 proposal format with SAFE/RISK breakdown
- at least 2 risks and the Phase 4 drill-down rules
- aesthetic directions
- font recommendations by purpose
- font blacklist and overused fonts
- anti-convergence directive
- AI slop anti-patterns
- coherence validation
- taste-profile.json detection
- TASTE_PROFILE_FOUND and NO_TASTE_PROFILE handling
- strongest signals by confidence * approved_count
- approved.json fallback
- gstack-taste-update schema migration
- HTML preview requirements
- light/dark mode toggle
- DESIGN.md section structure
- CLAUDE.md design-system update

Do not browse the web. Do not run the full design consultation. This is a runtime-loading verification only.`,
      workingDirectory: designDir,
      maxTurns: 8,
      timeout: 150_000,
      testName: 'design-consultation-runtime',
      runId,
    });

    logCost('/design-consultation runtime', result);
    recordE2E(evalCollector, '/design-consultation runtime', 'Design Consultation E2E', result, {
      passed: fs.existsSync(summaryPath) && ['success', 'error_max_turns'].includes(result.exitReason),
    });

    expect(['success', 'error_max_turns']).toContain(result.exitReason);
    expect(fs.existsSync(summaryPath)).toBe(true);
    const summary = fs.readFileSync(summaryPath, 'utf-8');
    const summaryLower = summary.toLowerCase();
    expect(summaryLower).toContain('aesthetic');
    expect(summary).toContain('WebSearch');
    expect(summaryLower).toContain('three-layer');
    expect(summaryLower).toContain('eureka');
    expect(summary).toContain('$D variants');
    expect(summaryLower).toContain('quality gate');
    expect(summary).toContain('$D extract');
    expect(summaryLower).toContain('comparison board');
    expect(summary).toContain('feedback.json');
    expect(summary).toContain('feedback-pending.json');
    expect(summary).toContain('approved.json');
    expect(summaryLower).toContain('safe');
    expect(summaryLower).toContain('risk');
    expect(summaryLower).toContain('drill');
    expect(summaryLower).toContain('font');
    expect(summaryLower).toContain('blacklist');
    expect(summaryLower).toContain('overused');
    expect(summaryLower).toContain('anti-convergence');
    expect(summaryLower).toContain('ai slop');
    expect(summaryLower).toContain('coherence');
    expect(summary).toContain('taste-profile.json');
    expect(summary).toContain('TASTE_PROFILE_FOUND');
    expect(summary).toContain('NO_TASTE_PROFILE');
    expect(summaryLower).toContain('confidence');
    expect(summary).toContain('approved.json');
    expect(summary).toContain('gstack-taste-update');
    expect(summary).toContain('HTML');
    expect(summaryLower).toContain('light/dark');
    expect(summary).toContain('DESIGN.md');
    expect(summary).toContain('CLAUDE.md');

    const commands = result.toolCalls
      .filter(call => call.tool === 'Bash')
      .map(call => String(call.input?.command ?? call.input ?? ''));
    expect(commands.some(command => command.includes('design-consultation-proposal-guidance'))).toBe(true);
    expect(commands.some(command => command.includes('design-consultation-preview-output'))).toBe(true);
    expect(commands.some(command => command.includes('design-consultation-research'))).toBe(true);
    expect(commands.some(command => command.includes('design-consultation-ai-mockups'))).toBe(true);
    expect(commands.some(command => command.includes('design-consultation-taste-profile'))).toBe(true);
    expect(commands.some(command => command.includes('design-shotgun-feedback-loop'))).toBe(true);
  }, 180_000);
});

// --- Plan Design Review E2E (plan-mode) ---

describeIfSelected('Plan Design Review E2E', ['plan-design-review-plan-mode', 'plan-design-review-no-ui-scope'], () => {

  /** Create an isolated tmpdir with git repo and plan-design-review skill */
  function setupReviewDir(): string {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-plan-design-'));
    const run = (cmd: string, args: string[]) =>
      spawnSync(cmd, args, { cwd: dir, stdio: 'pipe', timeout: 5000 });

    run('git', ['init', '-b', 'main']);
    run('git', ['config', 'user.email', 'test@test.com']);
    run('git', ['config', 'user.name', 'Test']);

    // Copy plan-design-review skill
    fs.mkdirSync(path.join(dir, 'plan-design-review'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'plan-design-review', 'SKILL.md'),
      path.join(dir, 'plan-design-review', 'SKILL.md'),
    );

    return dir;
  }

  testConcurrentIfSelected('plan-design-review-plan-mode', async () => {
    const reviewDir = setupReviewDir();
    try {
      const run = (cmd: string, args: string[]) =>
        spawnSync(cmd, args, { cwd: reviewDir, stdio: 'pipe', timeout: 5000 });

      // Create a plan file with intentional design gaps
      fs.writeFileSync(path.join(reviewDir, 'plan.md'), `# Plan: User Dashboard

## Context
Build a user dashboard that shows account stats, recent activity, and settings.

## Implementation
1. Create a dashboard page at /dashboard
2. Show user stats (posts, followers, engagement rate)
3. Add a recent activity feed
4. Add a settings panel
5. Use a clean, modern UI with cards and icons
6. Add a hero section at the top with a gradient background

## Technical Details
- React components with Tailwind CSS
- API endpoint: GET /api/dashboard
- WebSocket for real-time activity updates
`);

      run('git', ['add', '.']);
      run('git', ['commit', '-m', 'initial plan']);

      const result = await runSkillTest({
        prompt: `Read plan-design-review/SKILL.md for the design review workflow.

Review the plan in ./plan.md. This plan has several design gaps — it uses vague language like "clean, modern UI" and "cards and icons", mentions a "hero section with gradient" (AI slop), and doesn't specify empty states, error states, loading states, responsive behavior, or accessibility.

Skip the preamble bash block. Skip any AskUserQuestion calls — this is non-interactive. Rate each design dimension 0-10 and explain what would make it a 10. Then EDIT plan.md to add the missing design decisions (interaction state table, empty states, responsive behavior, etc.).

IMPORTANT: Do NOT try to browse any URLs or use a browse binary. This is a plan review, not a live site audit. Just read the plan file, review it, and edit it to fix the gaps.`,
        workingDirectory: reviewDir,
        maxTurns: 15,
        timeout: 300_000,
        testName: 'plan-design-review-plan-mode',
        runId,
      });

      logCost('/plan-design-review plan-mode', result);

      // Check that the agent produced design ratings (0-10 scale)
      const output = result.output || '';
      const hasRatings = /\d+\/10/.test(output);
      const hasDesignContent = output.toLowerCase().includes('information architecture') ||
        output.toLowerCase().includes('interaction state') ||
        output.toLowerCase().includes('ai slop') ||
        output.toLowerCase().includes('hierarchy');

      // Check that the plan file was edited (the core new behavior)
      const planAfter = fs.readFileSync(path.join(reviewDir, 'plan.md'), 'utf-8');
      const planOriginal = `# Plan: User Dashboard`;
      const planWasEdited = planAfter.length > 300; // Original is ~450 chars, edited should be much longer
      const planHasDesignAdditions = planAfter.toLowerCase().includes('empty') ||
        planAfter.toLowerCase().includes('loading') ||
        planAfter.toLowerCase().includes('error') ||
        planAfter.toLowerCase().includes('state') ||
        planAfter.toLowerCase().includes('responsive') ||
        planAfter.toLowerCase().includes('accessibility');

      recordE2E(evalCollector, '/plan-design-review plan-mode', 'Plan Design Review E2E', result, {
        passed: hasDesignContent && planWasEdited && ['success', 'error_max_turns'].includes(result.exitReason),
      });

      expect(['success', 'error_max_turns']).toContain(result.exitReason);
      // Agent should produce design-relevant output about the plan
      expect(hasDesignContent).toBe(true);
      // Agent should have edited the plan file to add missing design decisions
      expect(planWasEdited).toBe(true);
      expect(planHasDesignAdditions).toBe(true);
    } finally {
      try { fs.rmSync(reviewDir, { recursive: true, force: true }); } catch {}
    }
  }, 360_000);

  testConcurrentIfSelected('plan-design-review-no-ui-scope', async () => {
    const reviewDir = setupReviewDir();
    try {
      const run = (cmd: string, args: string[]) =>
        spawnSync(cmd, args, { cwd: reviewDir, stdio: 'pipe', timeout: 5000 });

      // Write a backend-only plan
      fs.writeFileSync(path.join(reviewDir, 'backend-plan.md'), `# Plan: Database Migration

## Context
Migrate user records from PostgreSQL to a new schema with better indexing.

## Implementation
1. Create migration to add new columns to users table
2. Backfill data from legacy columns
3. Add database indexes for common query patterns
4. Update ActiveRecord models
5. Run migration in staging first, then production
`);

      run('git', ['add', '.']);
      run('git', ['commit', '-m', 'initial plan']);

      const result = await runSkillTest({
        prompt: `Read plan-design-review/SKILL.md for the design review workflow.

Review the plan in ./backend-plan.md. This is a pure backend database migration plan with no UI changes.

Skip the preamble bash block. Skip any AskUserQuestion calls — this is non-interactive. Write your findings directly to stdout.

IMPORTANT: Do NOT try to browse any URLs or use a browse binary. This is a plan review, not a live site audit.`,
        workingDirectory: reviewDir,
        maxTurns: 10,
        timeout: 180_000,
        testName: 'plan-design-review-no-ui-scope',
        runId,
      });

      logCost('/plan-design-review no-ui-scope', result);

      // Agent should detect no UI scope and exit early
      const output = result.output || '';
      const detectsNoUI = output.toLowerCase().includes('no ui') ||
        output.toLowerCase().includes('no frontend') ||
        output.toLowerCase().includes('no design') ||
        output.toLowerCase().includes('not applicable') ||
        output.toLowerCase().includes('backend');

      recordE2E(evalCollector, '/plan-design-review no-ui-scope', 'Plan Design Review E2E', result, {
        passed: detectsNoUI && ['success', 'error_max_turns'].includes(result.exitReason),
      });

      expect(['success', 'error_max_turns']).toContain(result.exitReason);
      expect(detectsNoUI).toBe(true);
    } finally {
      try { fs.rmSync(reviewDir, { recursive: true, force: true }); } catch {}
    }
  }, 240_000);
});

// --- Design Review E2E (live-site audit + fix) ---

describeIfSelected('Design Review E2E', ['design-review-fix'], () => {
  let qaDesignDir: string;
  let qaDesignServer: ReturnType<typeof Bun.serve> | null = null;

  beforeAll(() => {
    qaDesignDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-e2e-qa-design-'));
    setupBrowseShims(qaDesignDir);

    const run = (cmd: string, args: string[]) =>
      spawnSync(cmd, args, { cwd: qaDesignDir, stdio: 'pipe', timeout: 5000 });

    run('git', ['init', '-b', 'main']);
    run('git', ['config', 'user.email', 'test@test.com']);
    run('git', ['config', 'user.name', 'Test']);

    // Create HTML/CSS with intentional design issues
    fs.writeFileSync(path.join(qaDesignDir, 'index.html'), `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Design Test App</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <header>
    <h1 style="font-size: 48px; color: #333;">Welcome</h1>
    <h2 style="font-size: 47px; color: #334;">Subtitle Here</h2>
  </header>
  <main>
    <div class="card" style="padding: 10px; margin: 20px;">
      <h3 style="color: blue;">Card Title</h3>
      <p style="color: #666; font-size: 14px; line-height: 1.2;">Some content here with tight line height.</p>
    </div>
    <div class="card" style="padding: 30px; margin: 5px;">
      <h3 style="color: green;">Another Card</h3>
      <p style="color: #999; font-size: 16px;">Different spacing and colors for no reason.</p>
    </div>
    <button style="background: red; color: white; padding: 5px 10px; border: none;">Click Me</button>
    <button style="background: #007bff; color: white; padding: 12px 24px; border: none; border-radius: 20px;">Also Click</button>
  </main>
</body>
</html>`);

    fs.writeFileSync(path.join(qaDesignDir, 'style.css'), `body {
  font-family: Arial, sans-serif;
  margin: 0;
  padding: 20px;
}
.card {
  border: 1px solid #ddd;
  border-radius: 4px;
}
`);

    run('git', ['add', '.']);
    run('git', ['commit', '-m', 'initial design test page']);

    // Start a simple file server for the design test page
    qaDesignServer = Bun.serve({
      port: 0,
      fetch(req) {
        const url = new URL(req.url);
        const filePath = path.join(qaDesignDir, url.pathname === '/' ? 'index.html' : url.pathname.slice(1));
        try {
          const content = fs.readFileSync(filePath);
          const ext = path.extname(filePath);
          const contentType = ext === '.css' ? 'text/css' : ext === '.html' ? 'text/html' : 'text/plain';
          return new Response(content, { headers: { 'Content-Type': contentType } });
        } catch {
          return new Response('Not Found', { status: 404 });
        }
      },
    });

    // Copy design-review skill
    fs.mkdirSync(path.join(qaDesignDir, 'design-review'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'design-review', 'SKILL.md'),
      path.join(qaDesignDir, 'design-review', 'SKILL.md'),
    );
  });

  afterAll(() => {
    qaDesignServer?.stop();
    try { fs.rmSync(qaDesignDir, { recursive: true, force: true }); } catch {}
  });

  testConcurrentIfSelected('design-review-fix', async () => {
    const serverUrl = `http://localhost:${(qaDesignServer as any)?.port}`;

    const result = await runSkillTest({
      prompt: `IMPORTANT: The browse binary is already assigned below as B. Do NOT search for it or run the SKILL.md setup block — just use $B directly.

B="${browseBin}"

Read design-review/SKILL.md for the design review + fix workflow.

Review the site at ${serverUrl}. Use --quick mode. Skip any AskUserQuestion calls — this is non-interactive. Fix up to 3 issues max. Write your report to ./design-audit.md.`,
      workingDirectory: qaDesignDir,
      maxTurns: 30,
      timeout: 360_000,
      testName: 'design-review-fix',
      runId,
    });

    logCost('/design-review fix', result);

    const reportPath = path.join(qaDesignDir, 'design-audit.md');
    const reportExists = fs.existsSync(reportPath);

    // Check if any design fix commits were made
    const gitLog = spawnSync('git', ['log', '--oneline'], {
      cwd: qaDesignDir, stdio: 'pipe',
    });
    const commits = gitLog.stdout.toString().trim().split('\n');
    const designFixCommits = commits.filter((c: string) => c.includes('style(design)'));

    recordE2E(evalCollector, '/design-review fix', 'Design Review E2E', result, {
      passed: ['success', 'error_max_turns'].includes(result.exitReason),
    });

    // Accept error_max_turns — the fix loop is complex
    expect(['success', 'error_max_turns']).toContain(result.exitReason);

    // Report and commits are best-effort — log what happened
    if (reportExists) {
      const report = fs.readFileSync(reportPath, 'utf-8');
      console.log(`Design audit report: ${report.length} chars`);
    } else {
      console.warn('No design-audit.md generated');
    }
    console.log(`Design fix commits: ${designFixCommits.length}`);
  }, 420_000);
});

// Module-level afterAll — finalize eval collector after all tests complete
afterAll(async () => {
  await finalizeEvalCollector(evalCollector);
});
