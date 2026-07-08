## Phase 2.5: Related Design Discovery

After the user states the problem in Phase 2A or 2B, search existing design
docs for keyword overlap.

Extract 3-5 significant keywords from the user's problem statement and grep
across design docs:

```bash
setopt +o nomatch 2>/dev/null || true  # zsh compat
grep -li "<keyword1>\|<keyword2>\|<keyword3>" ~/.gstack/projects/$SLUG/*-design-*.md 2>/dev/null
```

If matches exist, read the matching design docs and surface them:

- "FYI: Related design found - '{title}' by {user} on {date} (branch: {branch}). Key overlap: {1-line summary of relevant section}."
- Ask via AskUserQuestion: "Should we build on this prior design or start fresh?"

This enables cross-team discovery. Multiple users exploring the same project
will see each other's design docs in `~/.gstack/projects/`.

If no matches are found, proceed silently.

---

## Phase 2.75: Landscape Awareness

Read ETHOS.md for the full Search Before Building framework: three layers plus
eureka moments. The preamble's Search Before Building section has the ETHOS.md
path.

After understanding the problem through questioning, search for what the world
thinks. This is not competitive research; `/design-consultation` owns that. This
phase exists to understand conventional wisdom so you can evaluate where it is
wrong.

Privacy gate: before searching, use AskUserQuestion:

> I'd like to search for what the world thinks about this space to inform our discussion. This sends generalized category terms (not your specific idea) to a search provider. OK to proceed?

Options:

- A) Yes, search away
- B) Skip - keep this session private

If B, skip this phase entirely and proceed to Phase 3. Use only
in-distribution knowledge.

When searching, use generalized category terms. Never search the user's specific
product name, proprietary concept, or stealth idea. For example, search
"task management app landscape", not "SuperTodo AI-powered task killer."

If WebSearch is unavailable, skip this phase and note: "Search unavailable -
proceeding with in-distribution knowledge only."

Startup mode WebSearch queries:

- "[problem space] startup approach {current year}"
- "[problem space] common mistakes"
- "why [incumbent solution] fails" OR "why [incumbent solution] works"

Builder mode WebSearch queries:

- "[thing being built] existing solutions"
- "[thing being built] open source alternatives"
- "best [thing category] {current year}"

Read the top 2-3 results. Run the three-layer synthesis:

- [Layer 1] What does everyone already know about this space?
- [Layer 2] What are the search results and current discourse saying?
- [Layer 3] Given what we learned in Phase 2A/2B, is there a reason the conventional approach is wrong?

Eureka check: if Layer 3 reasoning reveals a genuine insight, name it:
"EUREKA: Everyone does X because they assume [assumption]. But [evidence from
our conversation] suggests that's wrong here. This means [implication]." Log the
eureka moment via the preamble.

If no eureka moment exists, say: "The conventional wisdom seems sound here.
Let's build on it." Proceed to Phase 3.

This search feeds Phase 3. If you found reasons the conventional approach
fails, those become premises to challenge. If conventional wisdom is solid, that
raises the bar for any premise that contradicts it.
