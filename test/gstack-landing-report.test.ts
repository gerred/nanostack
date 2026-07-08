import { describe, expect, test } from "bun:test";
import { renderLandingReport, type LandingResults } from "../bin/gstack-landing-report";

const baseMeta = {
  repo: "lambda-run/gstack",
  baseBranch: "main",
  baseVersion: "1.6.3.0",
  currentVersion: "1.6.3.0",
};

function results(patchOverride: Partial<LandingResults["patch"]> = {}): LandingResults {
  const shared = {
    host: "github" as const,
    offline: false,
    claimed: [],
    siblings: [],
    active_siblings: [],
    warnings: [],
  };
  return {
    micro: { ...shared, bump: "micro", version: "1.6.3.1", reason: "no collision; clean bump from base" },
    patch: { ...shared, bump: "patch", version: "1.6.4.0", reason: "no collision; clean bump from base", ...patchOverride },
    minor: { ...shared, bump: "minor", version: "1.7.0.0", reason: "no collision; clean bump from base" },
    major: { ...shared, bump: "major", version: "2.0.0.0", reason: "no collision; clean bump from base" },
  };
}

describe("gstack-landing-report renderer", () => {
  test("renders queue collisions, active siblings, and all bump levels", () => {
    const now = Math.floor(Date.now() / 1000);
    const out = renderLandingReport(results({
      claimed: [
        { pr: 1152, branch: "alpha-branch", version: "1.7.0.0" },
        { pr: 1153, branch: "beta-branch", version: "1.7.0.0" },
      ],
      siblings: [
        {
          path: "../tokyo-v2",
          branch: "feat/dashboard",
          version: "1.7.1.0",
          last_commit_ts: now - 3600,
          has_open_pr: false,
          is_active: true,
        },
      ],
      active_siblings: [
        {
          path: "../tokyo-v2",
          branch: "feat/dashboard",
          version: "1.7.1.0",
          last_commit_ts: now - 3600,
          has_open_pr: false,
          is_active: true,
        },
      ],
    }), baseMeta);

    expect(out).toContain("GSTACK LANDING REPORT");
    expect(out).toContain("Status:  ONLINE");
    expect(out).toContain("collision with #1152");
    expect(out).toContain("../tokyo-v2");
    expect(out).toContain("★ active");
    expect(out).toContain("micro bump:");
    expect(out).toContain("patch bump:");
    expect(out).toContain("minor bump:");
    expect(out).toContain("major bump:");
    expect(out).toContain("Two open PRs collide");
  });

  test("renders active sibling warning when queue has no collisions", () => {
    const now = Math.floor(Date.now() / 1000);
    const out = renderLandingReport(results({
      siblings: [
        {
          path: "../tokyo-v2",
          branch: "feat/dashboard",
          version: "1.7.1.0",
          last_commit_ts: now - 1800,
          has_open_pr: false,
          is_active: true,
        },
      ],
      active_siblings: [
        {
          path: "../tokyo-v2",
          branch: "feat/dashboard",
          version: "1.7.1.0",
          last_commit_ts: now - 1800,
          has_open_pr: false,
          is_active: true,
        },
      ],
    }), baseMeta);

    expect(out).toContain("Sibling worktree ../tokyo-v2 has v1.7.1.0");
    expect(out).toContain("rebump at land time");
  });

  test("renders offline fallback when host is unknown or queue query fails", () => {
    const out = renderLandingReport(results({
      host: "unknown",
      offline: true,
      warnings: ["host unknown; queue-awareness unavailable"],
    }), baseMeta);

    expect(out).toContain("Status:  OFFLINE");
    expect(out).toContain("host unknown; queue-awareness unavailable");
    expect(out).toContain("Fallback: local VERSION bumps still work");
  });

  test("renders clean queue action when there are no collisions or active siblings", () => {
    const out = renderLandingReport(results(), baseMeta);
    expect(out).toContain("Queue is clean. Next /ship will claim a slot without conflict.");
  });
});
