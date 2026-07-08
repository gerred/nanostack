

export function generateCompletenessSection(): string {
  return `## Completeness Principle — Boil the Lake
AI makes completeness cheap: recommend complete lakes (tests, edge cases, error paths), flag oceans (rewrites/multi-quarter migrations). Use \`Completeness: X/10\` for coverage tradeoffs (10 = all edge cases, 7 = happy path, 3 = shortcut). For kind differences, write \`Note: options differ in kind, not coverage — no completeness score.\` Do not fabricate scores.`;
}
