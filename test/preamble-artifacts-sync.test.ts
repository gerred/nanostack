import { describe, expect, test } from 'bun:test';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { spawnSync } from 'child_process';

const ROOT = path.resolve(import.meta.dir, '..');
const SCRIPT = path.join(ROOT, 'bin', 'gstack-preamble-artifacts-sync');

function runHelper(home: string, cwd: string = ROOT, extraEnv: Record<string, string> = {}) {
  return spawnSync(SCRIPT, {
    cwd,
    env: {
      ...process.env,
      HOME: home,
      GSTACK_HOME: path.join(home, '.gstack'),
      ...extraEnv,
    },
    encoding: 'utf-8',
    timeout: 5000,
  });
}

describe('gstack-preamble-artifacts-sync', () => {
  test('prints off when artifacts sync is not configured', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-artifacts-off-'));
    try {
      const result = runHelper(home);
      expect(result.status).toBe(0);
      expect(result.stdout).toContain('ARTIFACTS_SYNC: off');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('prints one-time privacy gate instructions when gbrain is available and prompt is unset', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-artifacts-privacy-'));
    try {
      const binDir = path.join(home, 'bin');
      fs.mkdirSync(binDir, { recursive: true });
      fs.writeFileSync(
        path.join(binDir, 'gbrain'),
        '#!/usr/bin/env bash\ncase "$1" in\n  doctor) echo \'{"ok":true}\'; exit 0 ;;\n  --version) echo "gbrain test"; exit 0 ;;\n  *) exit 0 ;;\nesac\n',
        { mode: 0o755 },
      );

      const result = runHelper(home, ROOT, { PATH: `${binDir}:${process.env.PATH ?? ''}` });
      expect(result.status).toBe(0);
      expect(result.stdout).toContain('ARTIFACTS_SYNC: off');
      expect(result.stdout).toContain('ARTIFACTS_SYNC_ACTION: Ask once using AskUserQuestion');
      expect(result.stdout).toContain('gstack-config set artifacts_sync_mode <full|artifacts-only|off>');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('surfaces restore hint when an artifacts remote exists but local repo is missing', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-artifacts-remote-'));
    try {
      fs.writeFileSync(path.join(home, '.gstack-artifacts-remote.txt'), 'https://github.com/example/artifacts.git\n');
      const result = runHelper(home);
      expect(result.status).toBe(0);
      expect(result.stdout).toContain('ARTIFACTS_SYNC: artifacts repo detected: https://github.com/example/artifacts.git');
      expect(result.stdout).toContain('gstack-brain-restore');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test('reports remote MCP mode as intentionally managed elsewhere when jq is available', () => {
    if (spawnSync('bash', ['-lc', 'command -v jq'], { encoding: 'utf-8' }).status !== 0) {
      return;
    }

    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'gstack-artifacts-remote-mcp-'));
    try {
      fs.writeFileSync(path.join(home, '.claude.json'), JSON.stringify({
        mcpServers: {
          gbrain: {
            type: 'url',
            url: 'https://brain.example.com/mcp',
          },
        },
      }));
      const result = runHelper(home);
      expect(result.status).toBe(0);
      expect(result.stdout).toContain('ARTIFACTS_SYNC: remote-mode (managed by brain server brain.example.com)');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });
});
