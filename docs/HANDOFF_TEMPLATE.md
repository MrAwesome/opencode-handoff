# Implementation Brief / Handoff Template

> Copy this into `docs/plans/<task>.md` (or `~/docs/agent-generated/<task>.md`) at the end of investigation.
> The investigator fills it in; a human reviews Goal, Scope, Done means, and Constraints.
> Keep it short and actionable. Point to files; do not paste code or logs.

## Goal

<!-- One or two sentences. What outcome do we want? Human-owned. -->

## Done means

<!-- Acceptance criteria. Concrete behavior, tests, commands. Human-owned; the implementing agent may not silently weaken this. -->

- [ ] 
- [ ] 
- [ ] Commands that must pass:
  - 
  - 

## Scope

### In scope

- 

### Explicitly out of scope / do not touch

- 

## Constraints and decisions

<!-- Rules, design decisions, compatibility requirements, user preferences. Include why for decisions that are not obvious. -->

- 
- 

## Problems and evidence

<!-- One block per problem. Confirmed facts vs hypotheses. File paths and lines. Repro commands. -->

### P1: <short title>

- **Symptom:**
- **Reproduction:**
- **Evidence (file:line / test / log):**
- **Confirmed cause:**
- **Hypothesis / remaining uncertainty:**
- **Proposed fix:**
- **Tests to add or update:**

### P2: <short title>

- **Symptom:**
- **Reproduction:**
- **Evidence:**
- **Confirmed cause:**
- **Hypothesis / remaining uncertainty:**
- **Proposed fix:**
- **Tests to add or update:**

## Approaches already tried and rejected

<!-- Important: prevents the next agent from repeating dead ends. -->

| Approach | Why rejected |
|---|---|
|  |  |

## Current repo state

<!-- Fill from git, not memory. -->

- Branch:
- Base commit:
- Uncommitted changes (`git status --short`):
- Files already modified:
- Tests currently failing:

## Relevant files and symbols

<!-- Paths and symbols the implementer should read first. Not full contents. -->

- `path/to/file.ts` — `functionOrClass` — why relevant
- `path/to/test.ts` — relevant test

## Order of work

1. 
2. 
3. 

## Open questions and risks

<!-- Questions the human must answer, or assumptions the implementer should verify before relying on. -->

- 

## Recommended next action

<!-- One concrete first step for the implementer. -->

1. Verify the brief against the current repo (`git status`, relevant files/tests).
2. Report any discrepancies to the human before editing.
3. Start with:
