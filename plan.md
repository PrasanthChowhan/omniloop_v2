# Harness Design for Long-Running Apps

This document outlines the architecture and implementation plan for `omniloop`, a robust harness designed to run autonomous software engineering agents. The design incorporates lessons from Anthropic's "Managed Agents" and "Harness Design" posts, and utilizes the Pi Agent SDK for session management.

## Proposed Architecture

The system will be exposed as a CLI tool (`omniloop`) and will operate in two distinct phases.

### 1. The CLI Entrypoint
- Users will trigger the system via terminal: `omniloop "create a website"`
- We will use native Node.js `process.argv` parsing (CLI flags) to keep dependencies light and simple.
- We will set up a `bin` entry in `package.json` to expose this command.

### 2. Phase 1: Planner & Critique
- **Warm Planner**: The Planner session is kept "warm" in memory. It retains the workspace tree, the generated `plan.md`, prior design decisions, and architectural context. This reduces latency and token usage during revisions since it avoids reloading the entire project.
- **Fresh Critique**: A new Critique session is instantiated for every audit pass. It has no memory of previous drafts or conversations. It evaluates *only* the latest `plan.md` against criteria like security, code duplication, performance, and best practices. This prevents anchoring bias.
- **Flow**: The Planner generates a draft -> Critique evaluates it -> Planner revises based on Critique. Once the Critique is satisfied, the final `plan.md` is written to disk.

### 3. Phase 2: Developer (The Ralph Loop)
- Implementing a "Ralph Loop" that decouples the "brain" (agent logic) from the "hands" (tools/execution).
- **Containerized Sandboxing**: To ensure the application is easily scalable, the "hands" will execute within ephemeral, containerized sandboxes (e.g. Docker). This allows horizontal scaling of workers and prevents rogue agent executions from affecting the host machine.
- The Developer agent will operate as a stateless orchestrator reacting to events in a durable session log.
- It will read the approved `plan.md`, break it down, and execute it by calling tools on the sandbox.
- If the agent encounters ambiguity or a question, it is strictly instructed to pause execution and ask the user for clarification before writing any code.

### 4. Telemetry and Evaluation
- **Langfuse Pi Agent Integration**: We will use the official integration for Pi Agent (`langfuse.com/integrations/developer-tools/pi-agent`) to seamlessly observe the multi-agent system.
- All sessions, prompts, tool calls, and LLM generations will be natively traced and logged to Langfuse without manual event mapping.
- This will allow us to monitor the agent's performance, evaluate the quality of the Critique loops, and score execution.
- **Note on Pi Agent:** We will strictly use the `@earendil-works/pi-coding-agent` **SDK** as an in-process Node.js library. This guarantees your app will **not** interact with, or conflict with, any globally installed Pi Agent CLI on your system. 

## Verification Plan

### Automated Tests
- Mock the Pi SDK LLM responses to test the interaction between the Warm Planner and Fresh Critique to ensure the loop successfully writes a file upon approval.
- Verify that Langfuse traces are being emitted correctly during a mock run.

### Manual Verification
- Run `omniloop "build a tic-tac-toe game in node" --plan` locally.
- Confirm that the `plan.md` is generated, the critique loop is visible in Langfuse, and the Developer loop starts accurately and asks questions if needed.
