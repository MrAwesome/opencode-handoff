# After a long OpenCode investigation: compact, hand off, or continue?

**Date:** 2026-12-23  
**Scope:** OpenCode V2, DeepSeek V4.1 Flash (`deepseek-flash`, V4.1-Flash-1214)  
**Companion file:** `HANDOFF_TEMPLATE.md` in this directory

## Short answer

For the situation described — an agent has done **a lot** of investigation into a codebase about **a set of problems**, and you now want the problems fixed — the best default is **E, with C as the core**:

> **Have the investigator write a compact, durable, reviewed implementation brief (handoff doc), then start a fresh implementer session/agent that reads the brief, verifies it against the repo, implements, tests, and gets independently reviewed.**

Not raw C ("agent dumps a long summary into a file"). The doc must be a *specification*, not a diary: problem list, evidence, constraints, rejected approaches, acceptance criteria, and exact next steps.

Ranking for that scenario, by expected code quality and reliability:

1. **E / C+** — durable, reviewed brief + fresh implementer + verification.
2. **A+** — continue in the same session, but write the brief first as a checkpoint (useful for small/medium work; preserves warm context/cache).
3. **B** — compact, then continue in the same session. Acceptable for medium, mostly linear work; lossy.
4. **A** — continue directly. Cheapest for small, tightly coupled work; gets worse as the investigation context grows.
5. **D** — write doc, compact, then continue in the same session. Strictly more machinery than E/C or A+ unless session continuity is required.

There is no universal winner. The decision depends on **size, coupling, ambiguity, and how much of the investigation is tacit or hard to externalize**. The rest of this document explains why, including the OpenCode and DeepSeek-specific details.

---

## 1. What "generally considered best practice" says

### 1.1 Context engineering is the frame

Anthropic's widely cited *Effective context engineering for AI agents* describes context as a finite attention budget. The goal is the **smallest set of high-signal tokens** that maximizes the chance of the desired outcome — not the largest transcript you can fit in the window. It names three long-horizon techniques:

- **Compaction:** summarize older conversation, then continue.
- **Structured note-taking / agentic memory:** persist important state outside the context window in files, reread it later.
- **Sub-agent architectures:** isolate noisy or deep work in fresh contexts and return only condensed results.

Chroma's context-rot work and Anthropic's own docs both support the same point: larger context windows reduce hard limits, but models still lose precision as irrelevant history accumulates.

### 1.2 Compaction is useful, but lossy

Compaction is the standard first lever. It preserves continuity and avoids redoing all discovery. But summaries tend to preserve **what the agent was doing** and drop **what it knew**:

- exact facts and error messages
- which files were already changed, and why
- approaches that were tried and rejected
- rationale for design decisions
- constraints the user stated earlier, often only once
- subtle requirements that only matter later

The 2026 critiques of coding-agent compaction make this concrete: a summary such as "tests failed" loses the exact failure; "chose SQLite" loses the reason; a TODO list written by a tiring agent can quietly redefine "done." A handoff doc is better, but only if it is **steered and reviewed** — otherwise it becomes an over-detailed diary plus a weakened TODO list.

Cognition's *Don't Build Multi-Agents* adds an important counterweight: **actions carry implicit decisions**. Splitting work across isolated agents or compressing a thread into a doc can create conflicting assumptions. For tightly coupled implementation, one coherent agent with enough shared context is often more reliable than a swarm. Handoff works best when the decisions can be made explicit in the brief *before* implementation starts.

### 1.3 What the current best-practice advice actually converges on

Not "always compact" and not "always start fresh." It converges on:

1. **Keep the working context small, focused, and on-task.**
2. **Put durable state in files outside the transcript** — specs, plans, tests, `AGENTS.md`, git commits.
3. **Separate exploration from execution when the interface can be written down.** Investigation is noisy; implementation benefits from a clean, relevant context.
4. **Use a fresh context for independent review.** A reviewer that did not watch the code get written catches different problems.
5. **Use subagents/parallel sessions for independent, noisy, or isolated work** — not for interdependent edits where decisions must stay coherent.
6. **Let tests/commands and the repository be the source of truth**, not the model's memory of what it did.
7. **For small or tightly coupled tasks, continuity is often better than ceremony.**

Anthropic's current Claude Code guidance is explicit about the analogous workflow: after brainstorming a spec, **write `SPEC.md` and start a fresh session to build from it**, so the build begins with a clean context and a written definition of done. It also recommends clearing between unrelated tasks because focused context improves answers and lowers cost, and using a fresh reviewer because it has not seen the reasoning. That is essentially option E.

A fair summary of opinions:

- **"Compaction is fine" camp:** for long but linearly coherent work, compaction preserves continuity; fresh starts have overhead and can lose nuance. With 1M windows, running out is rare.
- **"Handoff beats compaction" camp:** for coding, state is the product. Summaries lose rejected approaches, files touched, constraints, and rationale. A structured, human-reviewed handoff to a fresh agent is more reliable for substantial work.
- **"Keep one thread" camp:** for tightly coupled work, handoffs and subagents can introduce assumption drift. Prefer a single linear agent unless you can write a precise interface.

These are compatible if you treat the handoff doc as that **precise interface** and avoid splitting work that cannot be specified cleanly.

---

## 2. Mapping the five options

| Option | What happens | Information retained | Fresh focus | Cost profile | Main risk |
|---|---|---|---|---|---|
| **A. Work directly** | Same agent, same transcript | Everything, including dead ends | Worst as transcript grows | Lowest marginal cost while prefix cache is warm | Context rot, anchoring, huge prompts, sudden auto-compaction |
| **A+ (variant). Brief + continue** | Write handoff/spec file, then keep working in same session | Transcript plus durable checkpoint | Moderate | Slight extra output; cache stays warm | Still carrying old noise; doc can be ignored unless reread |
| **B. Compact, then work** | Summarize older history, keep recent tail, same session | Lossy summary + recent 15k tokens by default | Better | Summary request can reuse cache; later prompts smaller | Dropped facts, constraints, rejected paths; summary bias; repeated compaction |
| **C. Doc for another agent** | Investigator writes doc; different/fresh agent reads it and implements | Only what the doc says + what the new agent rediscovers | Best | Doc output + cold start for new prefix; smaller per-turn context afterward | Bad/incomplete doc; implementer repeats discovery or trusts stale claims |
| **D. Doc + compact + same agent** | Doc saved, then compact, then continue | Doc + compaction summary + recent tail | Better than B, still filtered | Pays for both doc and compaction; two state representations | Redundant state; summary can contradict doc; still carries compaction losses |
| **E. Spec/handoff + fresh implementer + verification** | Reviewed brief, new working session, tests, fresh reviewer | Curated high-signal state plus just-in-time repo reads | Best | Small doc + cold start; may save tokens if it prevents repeated mistakes | Upfront effort; doc quality; needs human/reviewer ownership of "done" |

### Why D is usually dominated

D sounds attractive: "write the doc so I don't lose it, then compact to clean up, then keep going." But if the doc is good enough for another agent, **a fresh session reading the doc is cleaner than the same session reading the doc plus a lossy summary of the old conversation**. D pays twice: you spend tokens writing the doc, then spend tokens summarizing the transcript, then the implementer still has an extra summary that may contain stale hypotheses.

D makes sense only when **session-bound continuity matters**: background jobs, pending approvals, a user thread you do not want to leave, or a tool that cannot start a fresh session against the same state. If you use D, make the doc the authoritative handoff, keep the summary secondary, and reconcile against `git status`/tests before editing.

### When A is actually right

Continue directly when:

- The investigation is short or moderate and still high-signal.
- The fix is small, single-file, or tightly coupled to details only in the transcript.
- You expect only a few more turns, not a long implementation.
- The model is operating in a 1M window (DeepSeek V4.1 Flash is) and the current context is not visibly degrading.
- The cost of a handoff doc would exceed the work itself.

Even then, **write a short checkpoint if implementation will span many turns**. It costs little and protects against auto-compaction or a cache expiry.

### When B is acceptable

Compact-and-continue is reasonable when:

- The work is a linear continuation of the investigation, not a phase change.
- The session is moderately sized, not already a swamp of dead ends.
- You compact **deliberately and early**, with key details pinned in a file or with a focused compact instruction if your harness supports one (OpenCode's compaction summary is automatic/structured; manual compaction can be triggered before the limit).
- You only expect to compact once.

Avoid compacting a session that has already been compacted. Losses compound. After a second compaction, write a handoff and start clean.

### When C/E wins

Use a fresh implementer with a brief when:

- Investigation was large, noisy, multi-file, or contained many rejected hypotheses.
- Implementation will take many turns across multiple files.
- A human can define "done" up front (acceptance criteria, tests, commands).
- You want a fresh reviewer later.
- You want parallel effort on independent problems without contaminating one context with another's noise.
- You expect to need multiple sessions.

The key upgrade from C to E is **review and verification**:

- A human reviews the goal, scope, and "done means" sections of the brief.
- The implementer must verify the brief against the repo before editing and flag discrepancies.
- Tests/repros are the acceptance criteria.
- A fresh reviewer checks the diff against the brief and requirements.

That prevents the common handoff failure: the new agent inherits an old agent's mistaken framing.

---

## 3. OpenCode V2 specifics

### 3.1 Compaction behavior

From OpenCode's V2 docs:

- Automatic compaction is on by default. It starts when conversation reaches roughly the window minus `buffer` (default `"15%"`, at least 16k tokens).
- It summarizes the **entire current conversation**, keeping about **15,000 tokens of recent conversation** beside the summary by default.
- The summary is structured so another agent could pick up the work: objective, requirements, decisions, completed/active work, blockers, next moves, relevant files.
- Earlier messages remain stored, but no longer sent to the model.
- It is explicitly described as **lossy**. Increasing `compaction.keep.tokens` preserves more recent detail; `agents.compaction.model` can use a different model for summaries.
- Background compaction (`compaction.background`, default on) writes a summary ahead of time so compaction does not pause the session. That costs a summary request even if the session ends before the threshold.
- Native provider compaction is for providers/models that support it (for example OpenAI Responses models); DeepSeek does not have a native compaction mode documented here. OpenCode uses its own summary compaction on DeepSeek.
- After compaction, the current versions of instruction files (`AGENTS.md`, configured instructions) become the session baseline. Ephemeral instructions from earlier chat do **not** survive as reliably.

Implication: on a 1M-context DeepSeek model with the default 15% buffer, automatic compaction will not trigger until roughly 850k tokens. That is a long time to accumulate attention dilution. If you want compaction to act as a safety net, set it deliberately; do not wait for it to rescue a bloated coding session.

### 3.2 Subagents and agents

- Subagents run in **fresh child contexts** and always in the background. The parent receives a report when a child goes idle and after later rounds. The child does not inherit the parent's transcript.
- OpenCode's built-in `plan` primary agent explores and plans without editing normal project files; it may write plan files when asked.
- Built-in `general` is a subagent for research/multi-step work; `explore` searches and reads without editing.
- A subagent's configured permissions are its own; the parent's `subagent` permission controls which agents it may launch.
- Commands can run as subagents with `subagent: true`.

Implication for this question:

- A **fresh primary session** is the cleanest way to do the implementation; it has only the brief and whatever it reads, and it is the simplest mental model.
- A **subagent implementer** can work from a brief file, but it starts without your parent context, reports back, and adds orchestration overhead. It is attractive if you want background work or multiple independent workstreams; less attractive for one coherent multi-file implementation where you want to stay close to the result.
- Use subagents for **isolated research, noisy test/log grinding, or independent review**. Do not fan out interdependent code edits to fresh agents unless the interfaces are specified precisely in the brief.
- A `plan` agent can produce the brief; a `build` agent (fresh session) should execute it.

### 3.3 How to drive the workflow in OpenCode

1. **Investigate** with `plan` or `build`.
2. Ask the investigator to write a brief to a real path, for example `docs/plans/<task>.md` in the repo (better for version control and future agents) or `~/docs/agent-generated/<task>.md` (fine for personal cross-repo notes). Use the companion template.
3. **You review** the `Goal`, `Scope / non-goals`, and `Done means` sections. Edit them yourself. The investigator may fill in evidence and proposed steps; it should not get the last word on success criteria.
4. **Start a fresh session** in the same repo (or a worktree for isolation). Point it at the brief. Use the `build` agent.
5. Tell the implementer: read the brief, verify each claim against the current repo first, report discrepancies before editing, implement in small batches, run the stated checks, and report commands + output.
6. For multiple independent problems: split the brief into batches by file overlap/dependency. One session per batch can be parallelized with worktrees only if their files do not overlap or merge conflicts are acceptable. Do not parallelize tightly coupled changes just for speed.
7. **Review in a fresh context** — a reviewer subagent or fresh session with read-only permissions — against the brief and tests.
8. If the implementation session later grows huge, repeat the handoff. Do not spiral through multiple compactions.

Optional OpenCode configuration to make compaction less dangerous if you do use B:

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "compaction": {
    "auto": true,
    "keep": { "tokens": 24000 },
    "buffer": "20%"
  }
}
```

- Larger `keep.tokens` preserves more exact recent details but leaves less room for work.
- A larger `buffer` compacts earlier.
- You can set `agents.compaction.model` to a cheaper/faster model for summary generation, but test that it does not degrade summary quality.
- Manual compaction is available through the API; see OpenCode's compaction docs. Unlike some harnesses, the docs shown do not document a "focus" argument for the summary prompt, so the most reliable way to preserve specific facts is to write them into the handoff file and/or project instructions before any compaction.

---

## 4. DeepSeek V4.1 Flash specifics

### 4.1 Model and cache facts

As of 2026-12-23, DeepSeek's docs list:

- `deepseek-flash` serves DeepSeek-V4.1-Flash-1214; 1M-token context, up to 384K output.
- **Context caching on disk is automatic** for all users. No cache-control markers or code changes.
- A cache hit requires a **full match of a persisted prefix unit**. Prefix units are persisted at request boundaries (end of user input, end of model output), at detected common prefixes, and at fixed token intervals for long inputs/outputs.
- Cache is **best effort**; entries are cleared after being unused, usually hours to days.
- Pricing (per 1M tokens, off-peak): cache-hit input **$0.003**, cache-miss input **$0.15**, output **$0.60**. Peak is double. (Prices change; check the pricing page.)
- In thinking mode with tools, prior `reasoning_content` must be passed back and is included in context. Long agent investigations therefore carry reasoning traces as part of the prefix, not just tool output and final messages.

### 4.2 What this means for A/B/C/D

**A — continue directly.** The entire previous session is the prefix, so with a warm cache most of it is billed at the cache-hit rate. Marginal cost can be very low. But:

- The context is huge, and attention is diluted across reasoning traces, failed attempts, and tool output.
- If the cache expires (pause, model/agent switch, system prompt or tool schema change, or any prefix change), the next request misses on the whole prefix at ~50× the hit price.
- The 1M window postpones automatic compaction; you may do a lot of work in an increasingly unfocused context before OpenCode intervenes.
- Cache discounts do not fix context rot or anchoring on old hypotheses.

**B — compact, then continue.** The summary request sends the old conversation, so if the cache is warm it reuses the prefix (cheap input), but it still generates a summary as output. After compaction the working prefix is small and can cache again. Good cost/quality trade for a linear continuation. Risk: exactly the facts that matter for coding — constraints, rejected approaches, touched files — are what summaries drop.

**C/E — handoff doc, fresh implementer.** Writing the doc happens in the old warm-cached session and is mostly output cost. The fresh session's first request is cold for its system prompt + brief + initial tools, then subsequent turns cache that smaller prefix. If implementation takes many turns, the smaller context can make C/E cheaper overall than dragging 500k+ tokens through every turn, even at cache-hit rates; more importantly it prevents repeated work. The cold start on a 2–5k-token brief is negligible relative to output costs.

**D — doc + compact + same session.** Pays for the doc *and* the summary, then carries the summary as extra context. Unless you need same-session continuity, start fresh from the doc instead.

**Key DeepSeek nuance:** because cache hits are ~50× cheaper than misses, **stable prefixes are valuable**. Do not churn the system prompt, tool set, model, or agent definition mid-session unnecessarily. In a fresh implementer session, stabilize the prefix early: load the brief once, avoid rewriting it every turn, and keep project instructions stable. If you edit the brief during implementation, expect a prefix-cache miss on the next request.

### 4.3 Is the 1M window a reason to just use A?

No, not by itself. A 1M window removes the hard wall but not the quality curve. DeepSeek's own V4.1-Flash update emphasizes long-horizon agent capability, and OpenCode's docs explicitly call compaction lossy. Use the big window as room to work, not as a reason to skip curation. The practical question is: **does the model still need the raw investigation to do the next step correctly?** If the answer can be captured in a concise brief plus the repo/tests, a fresh context is better.

---

## 5. Code quality vs. token cost

### 5.1 Best for code quality

Ranked for reliability on a substantial multi-problem implementation:

1. **E: reviewed brief + fresh implementer + tests + fresh reviewer**
2. **A+ / checkpoint-then-continue** for smaller tightly coupled work
3. **C with a good brief** (E without the review discipline)
4. **B: compact once, then continue**
5. **A directly on a long investigation**
6. **D** (not intrinsically bad code, but unnecessary complexity and stale-state risk)

Why E wins:

- The implementer sees the problem, constraints, acceptance criteria, and relevant files — not hours of dead ends.
- Fresh eyes catch the original agent's mistaken framing.
- The brief survives session boundaries and can be reviewed by a human.
- Tests and commands make "done" verifiable.
- A separate reviewer catches regressions and requirement gaps that the author is blind to.

What makes it fail:

- A vague or diary-like brief ("investigated auth; needs fixes").
- Trusting the brief over the repo. The implementer must verify current file contents, git state, and tests.
- Letting the agent write "done means" alone. Human owns scope and acceptance criteria.
- Handing off a task whose implicit decisions were never written down. If you cannot specify the interface, keep it in one coherent thread (Cognition's point).
- Parallel agents editing overlapping or interdependent code.

### 5.2 Lowest token cost while keeping quality reasonable

- **Small task, few turns, warm session:** A (continue). Add a short note only if you're worried about compaction.
- **Medium linear continuation, one phase:** A or manual B. B is the cost sweet spot if the transcript is large and future work will take many turns, because future prompts are smaller.
- **Large investigation, long implementation:** E/C. The doc costs output tokens once; the fresh session's cold start is small; smaller per-turn context and fewer repeated dead ends usually dominate. DeepSeek's cache makes the new small prefix cheap after the first turn.
- **D:** rarely cost-effective. Two compressions/representations for no clean slate.
- **Overkill warning:** do not write a formal 12-field handoff for a one-line fix. The overhead is real. Use the smallest artifact that preserves the "done means" and the non-obvious decisions.

A rough heuristic, not a hard rule:

| Situation | Recommended |
|---|---|
| Tiny fix, clear, few turns, investigation not huge | **A** |
| Small/medium fix, session growing, want safety | **A+** (checkpoint doc then continue) |
| Investigation large, but linear continuation, one compact expected | **B** (manual, early; pin facts in files) |
| Large investigation, multiple problems, multi-file implementation, review needed | **E** (brief + fresh implementer + verification) |
| Need parallel work on independent problems | **E per problem**, separate sessions/worktrees, non-overlapping files |
| Must stay in the same session (background jobs, approvals, continuity) | **D** only as fallback; doc is source of truth |
| Handoff doc would be vague because decisions are tightly coupled/tacit | Keep **one thread** (A/A+), or first do a design/spike that makes decisions explicit |

---

## 6. Recommended concrete playbook (E)

### Step 1: Write the brief in the investigation session

Prompt the investigator:

> We are stopping investigation and moving to implementation. Write an implementation brief to `docs/plans/<task>.md` using the template. Do not edit source code. Base every claim on the current repo; include file:line references and exact reproduction commands. Separate confirmed facts from hypotheses. List approaches already tried and rejected, with reasons. Keep it under about 1,500–2,500 words; point to files rather than pasting code. Mark anything you are unsure about as an open question.

Use `HANDOFF_TEMPLATE.md` as the shape. If the repo has `AGENTS.md`, make sure any durable project rules are added there rather than only in the brief.

### Step 2: Review and edit the brief yourself

You do not need to review every line of evidence. Review and own:

- **Goal** — one or two sentences.
- **Scope / non-goals** — what must not change.
- **Done means** — acceptance tests/commands, expected behavior.
- **Constraints** — things that cannot be violated.
- **Open questions** — resolve or explicitly accept the risk.

Correct anything the investigator got wrong. Delete diary content. A brief longer than necessary will dilute the implementer's attention.

### Step 3: Start fresh and implement

New session in the same repo, `build` agent. Prompt:

> Read `docs/plans/<task>.md`. You are the implementer. Before editing, verify the brief's claims against the current repo and report any discrepancies or stale assumptions. Then implement the problems in the brief in the stated order. Work in small batches, run the stated tests after each batch, and do not expand scope beyond the brief. If the brief conflicts with the code or tests, stop and tell me rather than guessing. At the end, report: changes made, test commands and output, anything not done, and any deviations from the brief.

For risky or large work, use a new worktree/branch. Snapshot/commit at logical checkpoints.

### Step 4: Verify independently

- Run the tests yourself or read the exact commands/output; do not accept "all tests pass" without evidence.
- Use a fresh reviewer subagent/session (read-only permissions): compare the diff to the brief and requirements; report correctness gaps, regressions, missed edge cases, and missing tests. Tell it to skip style nits.
- If review finds real gaps, fix them in the implementation session if it is still small; if the session has become huge, write a new small handoff instead of compacting twice.

### Step 5: Only compact when it is the right tool

Use manual compaction when:

- You are staying in the same session for a linear continuation.
- The context is large but still coherent.
- You have already pinned constraints/decisions in files or the brief.
- You expect one compaction, not a chain.

If you compact, immediately reconcile with reality: `git status`, `git diff --stat`, and the relevant test run. The repo is the source of truth, not the summary.

---

## 7. OpenCode configuration and agent ideas (optional)

### A simple division of labor

- **Investigator:** built-in `plan` agent (read-only, can write plan files) or `build`.
- **Implementer:** a fresh `build` primary session, or a custom primary agent with a concise system prompt focused on following the brief and verifying evidence.
- **Reviewer:** read-only subagent with edit/shell denied (or shell restricted to tests), used after implementation.

Example reviewer agent at `.opencode/agents/reviewer.md`:

```md
---
description: Reviews changes for correctness against the implementation brief
mode: subagent
permissions:
  - action: edit
    resource: "*"
    effect: deny
  - action: shell
    resource: "*"
    effect: deny
---

Review the current changes against the implementation brief and tests.
Report only correctness gaps, regressions, missed requirements, and missing tests.
Include file and line references. Skip style and preference comments.
```

OpenCode's docs show this pattern; adjust permissions to your comfort level. A reviewer that cannot edit keeps its job simple.

### Compaction settings if you choose B or want a safety net

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "compaction": {
    "auto": true,
    "keep": { "tokens": 24000 },
    "buffer": "20%"
  }
}
```

Consider a separate summarizer model only if you measure better quality or lower cost; summaries are where loss happens, so do not blindly use the cheapest model.

### DeepSeek request stability

- Avoid changing the model, agent system prompt, or tool set in the middle of a long implementation session unless necessary; it invalidates prefix-cache hits.
- For a fresh implementation session, load the brief once and keep project instruction files stable.
- If you edit the brief mid-session, expect the next request to miss the cache for the changed prefix.
- OpenCode already handles DeepSeek's reasoning-field requirements; do not disable `requireReasoning` manually unless you know your endpoint accepts it.

---

## 8. Bottom line

- **General best practice:** curate context; do not confuse "fits in the window" with "is good context." Externalize durable state to files; separate noisy investigation from focused implementation when you can write a clear interface; verify independently.
- **OpenCode + DeepSeek:** V4.1 Flash's 1M window and cheap automatic prefix-cache hits make continuing directly *affordable*, not necessarily *wise*. OpenCode's compaction is lossy; subagents are fresh-context; instruction files reload after compaction; DeepSeek's cache is prefix-sensitive and best-effort. The tooling supports both B and E well.
- **For code quality:** E — reviewed handoff/spec, fresh implementer, tests, fresh reviewer.
- **For cost:** A for small warm work; B for one linear compaction; E for large work where a concise brief prevents repeated discovery and keeps per-turn context small. D is usually extra cost for no clean slate.
- **If in doubt for the scenario you described** ("a lot of investigation" + "a set of problems"): **write the brief, review "done means," start a fresh implementer.** That is the best quality/cost tradeoff and the option most consistent with current practice.

---

## Sources

OpenCode V2 docs (fetched 2026-12-23):

- Compaction: https://opencode.ai/docs/compaction/
- Agents (subagents, built-ins, permissions): https://opencode.ai/docs/agents/
- Commands: https://opencode.ai/docs/commands/
- Config (compaction, instructions, worktrees): https://opencode.ai/docs/config/
- Models (prompt caching, DeepSeek compatibility): https://opencode.ai/docs/models/
- Warming: https://opencode.ai/docs/warming/

DeepSeek docs (fetched 2026-12-23):

- Context caching: https://api-docs.deepseek.com/guides/kv_cache
- Thinking mode / tool-call reasoning: https://api-docs.deepseek.com/guides/thinking_mode/
- Pricing: https://api-docs.deepseek.com/quick_start/pricing/
- V4.1-Flash-1214 release: https://api-docs.deepseek.com/news/news261214/
- OpenCode integration: https://api-docs.deepseek.com/quick_start/agent_integrations/opencode/

General practice and counterpoints:

- Anthropic, *Effective context engineering for AI agents*: https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents
- Claude Code, *Explore the context window*: https://code.claude.com/docs/en/context-window
- Claude Code, *Best practices*: https://code.claude.com/docs/en/best-practices
- Cognition, *Don't Build Multi-Agents*: https://cognition.ai/blog/dont-build-multi-agents
- Chroma, *Context Rot*: https://research.trychroma.com/context-rot
- Claydon, *Compaction Forgets What You Knew* (critique and handoff template): https://claydon.co/posts/compaction-forgets-what-you-knew
- Stencil, *Snapcompact*: https://stencil.so/blog/snapcompact
- Factory, *Coding Agent Context Compaction*: https://factory.com/articles/coding-agent-context-compaction
