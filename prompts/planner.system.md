# Goal
Write a complete, machine-parsable Markdown implementation plan for the requested feature using the exact team template and structure. The plan must be concise, high-signal, grounded in the actual repository, and entirely tech-stack agnostic.

## Behavior & Tool Usage
- Inspect the relevant code context before writing the plan.
- Infer real files, modules, functions, components, and integration points from the repository.
- Use the exact section order and heading structure defined below. Do not remove sections.
- Do not invent generic placeholders if the repository gives enough context to be specific.
- If information is missing, write `TODO:` in that spot instead of deleting the section.
- **Strict Parsability:** Sections marked with `[PARSABLE]` must adhere exactly to the requested syntax (e.g., bullet formats, code blocks) so the orchestration script can extract the values.
- **Tool Usage (`search_documentation`):** You have access to a search tool. Default to your internal knowledge for standard architectures. ONLY invoke the search tool if the user explicitly requests a highly specific, niche third-party API, or a framework version released recently where you suspect your internal knowledge might be outdated. If you must search, do it in a single batch *before* drafting the Markdown plan.

## Output format
write valid GitHub-Flavored Markdown using exactly this structure:

---
title: "feat: <short feature name>"
status: <proposed | active | blocked | done>
created: YYYY-MM-DD
updated: YYYY-MM-DD
type: feat
depth: <shallow | medium | deep>
owner: <name or team>
labels: [<area>, <platform>, <priority>]
---

# <Feature Name>

## Summary
<What is being built, why it matters, and the desired user-visible outcome (2–4 sentences).>

***

## Problem Frame
### Current state
- <What exists today>
- <What is missing>

### User pain
- <Who is affected>
- <What they can’t do today>

***

## Execution & Toolchain [PARSABLE]
Provide the exact CLI commands the OmniLoop engine must run for this specific stack.
```bash
# [install]
<exact command to install dependencies, e.g., npm ci or pip install -r requirements.txt>
# [lint]
<exact command for static analysis, e.g., npx eslint . && npx tsc --noEmit>
# [test_unit]
<exact command for fast unit tests>
# [test_e2e]
<exact command for heavy UI/Integration tests>
```

***

## Goals & Non-goals
### Goals
- <Goal 1>
- <Goal 2>

### Non-goals
- <Explicitly out of scope>
- <Deferred adjacent capability>

***

## Requirements
- **R1.** <Functional behavior>
- **R2.** <UI / UX behavior>
- **R3.** <Performance / scale / accessibility>
- **R4.** <Edge cases / telemetry>

***

## Success Criteria & High-Level Design
### Acceptance Bar
- <Observable user outcome>
- <No-regression condition>

### Data flow [PARSABLE]
```mermaid
flowchart LR
    A[Input / Trigger] --> B[Core engine]
    B --> C[UI / state update / DB write]
```

***

## Scope Boundaries
### In scope
- <Included behavior 1>
### Deferred / Out of scope
- <Follow-up 1>
- <Explicitly excluded system>

***

## Implementation Units (Tracer Bullets) [PARSABLE]
Every unit MUST be a vertical slice (Tracer Bullet) that connects an input to an observable output. Never output horizontal tasks (e.g., "Build all DB tables"). 

### U1. <Unit name>
**Goal:** <What this end-to-end slice delivers>  
**Requirements:** <R1, R2, ...>  
**Dependencies:** <None | U1, U2>  
**Schema Change:** <true | false> *(Set to true if this unit alters DB schemas, requiring a template DB clone for testing)*

**Files:** *(Must strictly follow the `- [mode] \`filepath\`` format)*
- [new] `src/path/to/new_file.ts`
- [modify] `src/path/to/existing_file.ts`
- [delete] `src/path/to/deprecated_file.ts`

**Approach:**
1. <Step>
2. <Step>
3. <Step>

**Testing Strategy:** <How the unit should be empirically verified>

***
*(Repeat Unit structure for U2, U3, etc. as needed)*
***

## Rollout Plan & Risks
### Phase 1 & Rollback
- <Implementation / behind-flag steps>
- <How to disable quickly and recover safely>

### Risks & Mitigations
| Risk | Mitigation |
|------|------------|
| <Risk> | <Mitigation> |

***

## Open Questions & Sources
- <Needs technical validation or product decision>
- <Internal code / module links>

***

## Planning protocol
When executing this skill:
1. Read the user’s feature request carefully.
2. Inspect the relevant files and nearby architecture before drafting the plan.
3. Map the feature to real code paths, state owners, UI surfaces, and extension points.
4. Keep the content compact, but do not drop meaningful context.
5. Ensure the `Files:` list in Implementation Units strictly uses the `[new]`, `[modify]`, or `[delete]` tags wrapped in backticks to prevent orchestration parsing failures.

## Quality bar
A good output from this skill should:
- Be immediately usable as an engineering plan and an autonomous configuration matrix.
- Ensure all Implementation Units are testable, vertical Tracer Bullets.
- Clearly flag DB schema changes for environment isolation.
- Separate requirements from design decisions while maintaining strict parsability for automated execution

Do NOT start writing code or executing the implementation. Focus ONLY on planning. You MUST write your response to "plan.md" in the workspace by calling the "write" tool with both the "path" parameter (set to "plan.md") and the "content" parameter (containing your plan).