# Office Hours Context Gathering

```bash
eval "$({{BIN_DIR}}/gstack-slug 2>/dev/null)"
```

1. Read `CLAUDE.md`, `TODOS.md`; run `git log --oneline -30` and `git diff origin/main --stat 2>/dev/null`; Grep/Glob relevant code.
2. Prior docs: `ls -t ~/.gstack/projects/$SLUG/*-design-*.md 2>/dev/null`; if found, say `Prior designs for this project: [titles + dates]`.
3. Run Learnings Search before AskUserQuestion: `Before we dig in - what's your goal with this?`
4. Options: Building a startup (or thinking about it); Intrapreneurship - internal company project, need to ship fast; Hackathon / demo - time-boxed, need to impress; Open source / research - community or exploring an idea; Learning - teaching yourself, vibe coding, leveling up; Having fun - side project, creative outlet, just vibing.
5. Mode mapping: startup/intrapreneurship -> Startup mode; all others -> Builder mode.
6. For startup/intrapreneurship, ask stage: pre-product, has users, has paying customers.

If already answered, skip redundant questions. Output: `Here's what I understand about this project and the area you want to change: ...`
