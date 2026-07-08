import { describe, test, expect } from 'bun:test';
import * as fs from 'fs';
import * as path from 'path';
import { gunzipSync } from 'zlib';

const TEST_DIR = import.meta.dir;
const LEGACY_TEST_NAME_ALIASES: Record<string, string> = {
  'contributor-mode': 'operational-learning',
};

function extractSelectedSuites(source: string): string[] {
  const names = new Set<string>();

  for (const match of source.matchAll(/describeIfSelected\('([^']+)'/g)) names.add(match[1]);
  for (const match of source.matchAll(/\bsuite:\s*'([^']+)'/g)) names.add(match[1]);

  return [...names].sort();
}

function extractSelectedTestNames(source: string): string[] {
  const names = new Set<string>();

  for (const match of source.matchAll(/describeIfSelected\(\s*'[^']+'\s*,\s*\[([\s\S]*?)\]/g)) {
    for (const name of match[1].matchAll(/'([^']+)'/g)) names.add(name[1]);
  }

  for (const match of source.matchAll(/\b(?:testIfSelected|testConcurrentIfSelected)\('([^']+)'/g)) {
    names.add(match[1]);
  }
  for (const match of source.matchAll(/\btestName:\s*'([^']+)'/g)) names.add(match[1]);

  return [...names].sort();
}

describe('legacy skill-e2e entrypoint', () => {
  test('paid E2E scenarios live in split suites with the legacy source archived', () => {
    const splitSuites = fs
      .readdirSync(TEST_DIR)
      .filter(file => file.startsWith('skill-e2e-') && file.endsWith('.test.ts'))
      .sort();
    const archivePath = path.join(TEST_DIR, 'skill-e2e.test.ts.gz');

    expect(splitSuites.length).toBeGreaterThan(0);
    expect(splitSuites).toContain('skill-e2e-bws.test.ts');
    expect(splitSuites).toContain('skill-e2e-workflow.test.ts');
    expect(splitSuites).toContain('skill-e2e-coverage-triage.test.ts');
    expect(splitSuites).toContain('skill-e2e-ship-idempotency.test.ts');
    expect(fs.existsSync(archivePath)).toBe(true);

    const legacySource = gunzipSync(fs.readFileSync(archivePath)).toString('utf-8');
    const activeSource = splitSuites
      .map(file => fs.readFileSync(path.join(TEST_DIR, file), 'utf-8'))
      .join('\n');

    const activeSuites = extractSelectedSuites(activeSource);
    const activeTestNames = extractSelectedTestNames(activeSource);
    const missingSuites = extractSelectedSuites(legacySource).filter(name => !activeSuites.includes(name));
    const missingTestNames = extractSelectedTestNames(legacySource).filter(name => {
      const activeName = LEGACY_TEST_NAME_ALIASES[name] ?? name;
      return !activeTestNames.includes(activeName);
    });

    expect(missingSuites).toEqual([]);
    expect(missingTestNames).toEqual([]);
  });
});
