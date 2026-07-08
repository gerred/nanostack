import { afterEach, describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "..");
const DETECT = join(ROOT, "bin", "gstack-deploy-detect");
const dirs: string[] = [];

function makeDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "gstack-deploy-detect-"));
  dirs.push(dir);
  return dir;
}

function runDetect(cwd: string): string {
  const result = spawnSync(DETECT, { cwd, encoding: "utf8" });
  expect(result.status).toBe(0);
  return result.stdout;
}

afterEach(() => {
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe("gstack-deploy-detect", () => {
  test("detects Fly.io and prints fly.toml for app-name extraction", () => {
    const dir = makeDir();
    writeFileSync(join(dir, "fly.toml"), 'app = "my-cool-app"\n');
    const out = runDetect(dir);
    expect(out).toContain("PLATFORM:fly");
    expect(out).toContain('app = "my-cool-app"');
  });

  test("detects static platform files", () => {
    const dir = makeDir();
    mkdirSync(join(dir, ".vercel"));
    writeFileSync(join(dir, "netlify.toml"), "[build]\n");
    writeFileSync(join(dir, "Procfile"), "web: node server.js\n");
    writeFileSync(join(dir, "railway.toml"), "[deploy]\n");
    const out = runDetect(dir);
    expect(out).toContain("PLATFORM:vercel");
    expect(out).toContain("PLATFORM:netlify");
    expect(out).toContain("PLATFORM:heroku");
    expect(out).toContain("PLATFORM:railway");
  });

  test("detects deploy workflows and project type hints", () => {
    const dir = makeDir();
    mkdirSync(join(dir, ".github", "workflows"), { recursive: true });
    writeFileSync(join(dir, ".github", "workflows", "cd.yml"), "name: deploy production\n");
    writeFileSync(join(dir, "package.json"), '{"bin":{"tool":"cli.js"}}\n');
    writeFileSync(join(dir, "gstack.gemspec"), "Gem::Specification.new\n");
    const out = runDetect(dir);
    expect(out).toContain("DEPLOY_WORKFLOW:.github/workflows/cd.yml");
    expect(out).toContain("PROJECT_TYPE:cli");
    expect(out).toContain("PROJECT_TYPE:library");
  });
});
