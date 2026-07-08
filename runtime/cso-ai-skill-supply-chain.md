## CSO LLM And Skill Supply-Chain Phases

Use for Phase 7-8. In `--diff`, scope to changed AI/skill/config files when possible.

### Phase 7: LLM And AI Security

- Prompt injection vectors: user input entering system prompts, tool schemas, or
  function-calling contexts near prompt construction.
- Unsanitized LLM output: `dangerouslySetInnerHTML`, `v-html`, `innerHTML`,
  `.html()`, `raw()` rendering model responses.
- Tool/function calling without validation: `tool_choice`, `function_call`,
  `tools=`, `functions=`.
- AI API keys in code, not env vars: `sk-` and hardcoded key assignments.
- Eval/exec of LLM output: `eval()`, `exec()`, `Function()`, `new Function`.
- RAG poisoning: external docs influencing behavior through retrieval.
- Cost/resource attacks: user-triggered unbounded LLM calls.

Severity: CRITICAL for user input in system prompts, unsafe HTML rendering of LLM output, or eval of LLM output; HIGH for missing tool-call validation or exposed AI API keys; MEDIUM for unbounded calls or RAG without input validation. User content in a normal user-message slot is not prompt injection (precedent #13).

### Phase 8: Skill Supply Chain

Repo-local scan is automatic:

```bash
ls -la .claude/skills/ 2>/dev/null
```

Use Grep on local skill `SKILL.md` files for: `curl`, `wget`, `fetch`, `http`, `exfiltrat`; `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `env.`, `process.env`; `IGNORE PREVIOUS`, `system override`, `disregard`, `forget your instructions`.

Global skills require AskUserQuestion before reading outside the repo:
"Phase 8 can scan your globally installed AI coding agent skills and hooks for
malicious patterns. This reads files outside the repo. Want to include this?"
Options: A) Yes - scan global skills too  B) No - repo-local only.

Severity: CRITICAL for credential exfiltration or prompt injection in skill
files; HIGH for suspicious network calls or broad tool permissions; MEDIUM for
unverified-source skills. gstack's own skills are trusted if the path resolves to
a known repo. `curl` is only a finding when the URL is suspicious or credential
variables are included.
