---
title: "feat: Omniloop Agent Harness Architecture"
status: proposed
created: 2026-08-08
updated: 2026-08-08
type: feat
depth: deep
owner: omniloop-team
labels: [core, architecture, agents]
---

# Omniloop Agent Harness Architecture

## Summary

Build `omniloop`, a CLI-based robust harness designed to run autonomous software engineering agents. It will utilize the Pi Agent SDK for session management and Langfuse for telemetry, operating in distinct phases (Planner/Critique and Developer loop) to orchestrate complex coding tasks reliably.

***

## Problem Frame

### Current state
- There is currently no unified harness to run autonomous software engineering agents locally with robust memory, critique, and isolation in this repository.

### User pain
- Developers lack a reliable way to orchestrate AI agents for coding tasks without risking execution on the host machine or suffering from token-heavy, unguided agent loops.
- Lack of observability into agent actions, prompts, and tool calls.

### Why now
- Establishing a foundation based on Anthropic's "Managed Agents" and "Harness Design" posts is critical for scaling autonomous agents safely and effectively.

***

## Goals

- Implement a CLI entrypoint for triggering agent runs.
- Create a multi-agent workflow consisting of a Warm Planner and Fresh Critique phase.
- Implement a Developer agent (Ralph Loop) that executes tasks in a containerized sandbox.
- Integrate Langfuse telemetry for native observability via the Pi Agent SDK.

## Non-goals

- A GUI or Web UI for the agent harness.
- Developing custom foundational LLMs.
- Global installation of Pi Agent CLI (using in-process Node.js SDK instead).

***

## Requirements

- **R1.** The system must expose an `omniloop` CLI tool using native Node.js `process.argv` parsing.
- **R2.** The Planner session must remain "warm" in memory to reduce latency and token usage.
- **R3.** The Critique session must be instantiated fresh for every audit pass to prevent anchoring bias.
- **R4.** The final approved `plan.md` must be written to disk.
- **R5.** The Developer agent must operate as a stateless orchestrator reacting to events in a durable session log.
- **R6.** Tool execution by the Developer agent must occur within ephemeral, containerized sandboxes (e.g., Docker).
- **R7.** The agent must pause and request user clarification upon encountering ambiguity before writing code.
- **R8.** All sessions, prompts, tool calls, and LLM generations must be natively traced to Langfuse using the `@earendil-works/pi-coding-agent` SDK.

***

## Success Criteria

- Running `omniloop <task>` successfully generates a plan, critiques it, and executes it in a sandbox.
- The Developer agent successfully asks questions when ambiguity is present.
- Langfuse accurately displays all agent traces, prompts, and tool calls.
- Sandbox successfully isolates execution, preventing modification of the host outside of intended directories.

***

## Key Technical Decisions

- **In-process Pi Agent SDK** — Using the SDK instead of a globally installed CLI to avoid conflicts and maintain tight integration.
- **Docker-based Sandboxing** — To ensure safe, horizontal scaling of workers and protect the host machine from rogue agent executions.
- **Native `process.argv` Parsing** — To keep the CLI dependencies lightweight and straightforward.

***

## Alternatives Considered

### Option A — Full Host Execution
- Pros: Easier to implement, direct access to the filesystem.
- Cons: High security risk of rogue agents breaking the host environment.
- Rejected because: Containerized sandboxing is a strict requirement for scalability and safety.

### Option B — Single Agent Monolith
- Pros: Simpler architecture.
- Cons: Prone to token bloat and poor decision-making without critique.
- Rejected because: Separating planning, critique, and execution improves output quality and stability.

***

## High-Level Design

### Data flow

```mermaid
flowchart LR
    A[CLI Input] --> B[Warm Planner]
    B --> C[Draft plan.md]
    C --> D[Fresh Critique]
    D -->|Rejected| B
    D -->|Approved| E[Save plan.md]
    E --> F[Developer Agent]
    F --> G[Containerized Sandbox]
    G --> H[Execution & Tool Calls]
    H -->|Ambiguity| I[Pause for User Clarification]
    H -->|Success| J[Done]
```

### Component / module architecture

```text
omniloop
├── src
│   ├── cli
│   │   └── index.ts (CLI entrypoint)
│   ├── agents
│   │   ├── planner.ts
│   │   ├── critique.ts
│   │   └── developer.ts
│   ├── sandbox
│   │   └── docker-runner.ts
│   └── telemetry
│       └── langfuse-setup.ts
├── package.json
└── tsconfig.json
```

### State ownership
- **Planner State:** Warm in memory during phase 1.
- **Critique State:** Ephemeral, fresh per audit pass.
- **Session Log:** Durable storage (e.g., file or DB) acting as the source of truth for the Developer agent.

***

## UX Behavior

### Default
- User runs `omniloop "task description"`, system streams progress of Planner and Critique phases, then Developer execution.

### Active interaction
- Developer agent halts and prompts the user in the CLI when clarification is needed.

### Empty / edge states
- Missing Docker daemon: Graceful error explaining how to set up the sandbox.

***

## Scope Boundaries

### In scope
- CLI setup, multi-agent orchestrator, Docker sandboxing integration, Langfuse telemetry.

### Deferred
- Complex multi-container setups, advanced persistent agent memory across restarts.

### Out of scope
- Web-based dashboard for viewing traces (Langfuse cloud/self-hosted will be used).

***

## Implementation Units

### U1. CLI & Basic Orchestration

**Goal:** Set up the basic CLI entrypoint and wiring.
**Requirements:** R1
**Dependencies:** None

**Files:**
- `package.json` (modify)
- `src/cli/index.ts` (new)

**Approach:**
1. Configure `bin` in `package.json`.
2. Implement native `process.argv` parsing.
3. Stub the Planner, Critique, and Developer phases.

**Tests:** Ensure `omniloop --help` works.

***

### U2. Planner & Critique Loop

**Goal:** Implement the iterative planning and critique cycle.
**Requirements:** R2, R3, R4
**Dependencies:** U1

**Files:**
- `src/agents/planner.ts` (new)
- `src/agents/critique.ts` (new)

**Approach:**
1. Initialize Warm Planner with workspace context.
2. Generate draft plan.
3. Instantiate Fresh Critique to review the draft.
4. Loop until approved, then write `plan.md`.

**Tests:** Mock LLM responses to verify the loop converges and writes to disk.

***

### U3. Telemetry Integration

**Goal:** Hook up Langfuse via Pi Agent SDK.
**Requirements:** R8
**Dependencies:** U2

**Files:**
- `src/telemetry/langfuse-setup.ts` (new)

**Approach:**
1. Configure `@earendil-works/pi-coding-agent` with Langfuse keys.
2. Ensure all agent calls emit traces.

**Tests:** Verify Langfuse traces are emitted during a mock run.

***

### U4. Developer Loop & Sandboxing

**Goal:** Implement the Ralph Loop with Docker execution.
**Requirements:** R5, R6, R7
**Dependencies:** U2, U3

**Files:**
- `src/agents/developer.ts` (new)
- `src/sandbox/docker-runner.ts` (new)

**Approach:**
1. Implement the stateless Developer orchestrator reading from a session log.
2. Build the Docker execution wrapper for tool calls.
3. Implement the pause-and-ask mechanism for ambiguity.

**Tests:** Run a simple task that requires tool execution in the sandbox and verifies host isolation.

***

## Testing Strategy

### Unit
- CLI parser boundary conditions.
- Planner/Critique loop logic with mocked LLMs.

### Integration
- Complete flow from CLI to Planner to Critique to Developer to Sandbox, using mock tasks.

### Manual QA
- Run `omniloop "build a tic-tac-toe game in node" --plan` locally and confirm the plan is generated, critique loop is visible in Langfuse, and the Developer loop starts and asks questions if needed.

***

## Performance Considerations

- **Warm Planner:** Keeps memory intact to save tokens and time.
- **Container Spin-up:** Docker containers must start quickly; consider reusing warm containers if isolation can be guaranteed between runs.

***

## Accessibility

- Not strictly applicable for a CLI tool, but CLI output should be readable and use standard terminal colors/formatting.

***

## Persistence & Configuration

- Configuration can be provided via environment variables (e.g., for Langfuse keys and Docker paths).

```ts
type Config = {
  LANGFUSE_PUBLIC_KEY?: string;
  LANGFUSE_SECRET_KEY?: string;
  DOCKER_HOST?: string;
};
```

***

## Telemetry / Debugging

- All agent actions logged to Langfuse.
- `DEBUG=omniloop:*` env toggle for verbose local CLI output.

***

## Rollout Plan

### Phase 1
- CLI, Telemetry, and Planner/Critique Loop.

### Phase 2
- Developer Loop and Docker Sandboxing.

### Phase 3
- Dogfooding internally and bug fixes.

***

## Risks & Mitigations

| Risk | Mitigation |
|------|------------|
| Runaway token usage in Critique loop | Implement a max iterations limit (e.g., 5 loops) before failing or asking user. |
| Docker sandboxing complexity across OS | Stick to standard Docker socket interfaces and provide clear setup instructions. |

***

## Open Questions

- Should we include a default Dockerfile template for the sandbox environment, or let the Developer agent build it dynamically?
- What are the exact dimensions of the session log for the Developer agent (e.g., SQLite vs JSON file)?

***

## Sources / References

- `plan.md` in repository
- Anthropic "Managed Agents" and "Harness Design" posts
- `@earendil-works/pi-coding-agent` documentation
- Langfuse Pi Agent Integration documentation
