# System Design

## Runtime Architecture
- **Environment:** Node.js CLI tool.
- **Execution Model:** In-process logic interacting with external containerized sandboxes (e.g., Docker) for untrusted tool execution.

## Services/Modules
- **CLI Parser:** Uses `process.argv` for lightweight argument handling. Supports `--tasks`, `--loop`, `--resume`, `--plan-file`, `--stream`, and `--no-edit` flags.
- **Planner Service:** Manages the stateful "Warm Planner".
- **Critique Service:** Manages the stateless "Fresh Critique" evaluation.
- **Extractor Service:** Stateless agent that parses the approved markdown plan into a structured task list.
- **Developer Service:** Orchestrates the "Ralph Loop". Each task is executed in a fresh agent session with a 3-attempt retry limit. Supports `--no-edit` mode for local/small model compatibility.
- **Sandbox Manager:** Interacts with the container daemon to spin up and tear down execution environments.

## Interfaces
- **Pi Agent SDK:** Utilized strictly as an in-process library `@earendil-works/pi-coding-agent`.
- **Langfuse API:** Receives telemetry traces, LLM generation metrics, and versioned prompt content. Prompts are pre-fetched at startup and compiled at runtime. Each generation span is linked to the exact prompt version used.

## Protocols
- Local inter-process communication (or Docker API) for sandbox interactions.
- HTTP/REST for external LLM inference and telemetry endpoints.

## Persistence Model
- Local file system for intermediate state (e.g., `plan.md`) and execution logs (`.omniloop/agent.log`, which is generated only when tracing is enabled via `--trace`).
- Langfuse cloud for session traces and evaluation scores.
- Local repository folder `resources/pi-agent` to contain and package the custom, in-house agent extensions.

## Deployment Assumptions
- Distributed as an npm package or local CLI executable.
- Requires Docker (or compatible container runtime) installed on the host machine.

## Integration Boundaries
- Network egress is required for LLM API calls and Langfuse telemetry.
- File system access is restricted to the target workspace directory.

## Further Reading
- [Architectural Decisions](./docs/decisions/)
- [Architecture Details](./ARCHITECTURE.md)
