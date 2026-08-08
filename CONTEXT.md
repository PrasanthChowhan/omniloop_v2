# Context

## What the product does
`omniloop` is a CLI tool that acts as a harness to run autonomous software engineering agents. It takes user prompts to generate implementation plans and executes them in a sandboxed environment.

## Target Users
Developers and AI practitioners looking to automate complex coding tasks via a reliable, loop-based autonomous agent architecture.

## Primary Workflows
1. **Planning Phase:** A "Warm Planner" agent generates an implementation plan, which a "Fresh Critique" agent reviews. The loop iterates until the critique is satisfied.
2. **Execution Phase (Ralph Loop):** A Developer agent reads the approved plan and executes tool calls against a containerized sandbox.

## Glossary
- **Warm Planner:** An agent instance that retains workspace memory and state across revisions.
- **Fresh Critique:** A stateless agent instance created per audit pass to prevent anchoring bias.
- **Ralph Loop:** A decoupled execution loop separating the agent's logic ("brain") from its tools ("hands").
- **Sandbox:** A containerized environment where code execution takes place to prevent host system damage.

## Major Entities
- `Session`: The durable log of events and interactions for an agent run.
- `Plan`: The structured output (`plan.md`) produced by the planner.

## State/Data Flow Overview
User Input -> CLI -> Warm Planner -> Plan Draft -> Fresh Critique -> (Iterate if needed) -> Final Plan -> Developer Agent -> Sandbox Tool Execution -> Telemetry (Langfuse).

## Assumptions
- Uses the Pi Agent SDK as an in-process library.
- Does not conflict with globally installed Pi Agent CLI tools.
- Telemetry is handled seamlessly via Langfuse integrations.

## Further Reading
- [Architecture Details](./ARCHITECTURE.md)
- [System Design](./SYSTEM_DESIGN.md)
- [Feature Plans](./docs/plans/)
