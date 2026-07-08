import type { TemplateContext } from '../types';

export function generateAskUserFallback(): string {
  return 'Ask fallback before any prompt: run Runtime Guidance below first; if unavailable, AskUserQuestion tool_use only with D<N>, ELI10, stakes, `Recommendation: <choice> because <reason>`, Completeness/Boil the Lake N/10 or kind-note, `Pros / cons:` with >=2 ✅ and >=1 ❌ per option, `Net:`, and one literal `(recommended)` option label. Short labels; no hidden brief fields.';
}

export function generateAskUserFormat(_ctx: TemplateContext): string {
  return generateAskUserFallback();
}
