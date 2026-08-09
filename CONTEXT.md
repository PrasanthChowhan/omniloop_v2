# Context

## What the product does
`omniloop` is a CLI tool that acts as a harness to run autonomous software engineering agents. It takes user prompts to generate implementation plans and executes them in a sandboxed environment.

## Target Users
Developers and AI practitioners looking to automate complex coding tasks via a reliable, loop-based autonomous agent architecture.

## Primary Workflows
1. **Planning Phase:** A "Warm Planner" agent generates an implementation plan, which a "Fresh Critique" agent reviews. The loop iterates until the critique is satisfied.
2. **Extraction Phase:** A stateless "Extractor" agent parses the approved markdown plan and generates a structured task list (`session.json`).
3. **Execution Phase (Ralph Loop):** A Developer agent reads the structured tasks and executes tool calls against a containerized sandbox.

## Glossary
- **Warm Planner:** An agent instance that retains workspace memory and state across revisions.
- **Fresh Critique:** A stateless agent instance created per audit pass to prevent anchoring bias.
- **Extractor:** A stateless agent instance used to parse the approved markdown plan and extract a structured JSON list of sequential tasks.
- **Ralph Loop:** A decoupled execution loop separating the agent's logic ("brain") from its tools ("hands").
- **Sandbox:** A containerized environment where code execution takes place to prevent host system damage.

## Major Entities
- `Session`: The durable log of events and interactions for an agent run.
- `Plan`: The structured output (`plan.md`) produced by the planner.
- `session.json`: The state file stored at `.omniloop/session.json` which tracks the structured task list and execution status.

## State/Data Flow Overview
User Input -> CLI -> (Prompt Pre-fetch from Langfuse) -> Warm Planner -> Plan Draft -> Fresh Critique -> (Iterate if needed) -> Final Plan -> Extractor -> session.json -> Developer Agent -> Sandbox Tool Execution -> Telemetry (Langfuse, with prompt version links).

## Assumptions
- Uses the Pi Agent SDK as an in-process library.
- Does not conflict with globally installed Pi Agent CLI tools.
- Telemetry is handled seamlessly via Langfuse integrations.
- When Langfuse credentials are present, prompts are fetched from Langfuse Prompt Management at startup and linked to each generation trace. Local `prompts/*.md` files are used as offline fallbacks.

## Further Reading
- [Architecture Details](./ARCHITECTURE.md)
- [System Design](./SYSTEM_DESIGN.md)
- [Feature Plans](./docs/plans/)
