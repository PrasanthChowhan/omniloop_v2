# ADR 0001: Docker Sandbox Mount Strategy

## Context

Autonomous developer agents can execute harmful shell commands on the host machine. To prevent this, we need containerized sandboxing (Docker). However, the developer agent also needs to read and write files within the workspace repository.

## Options Considered

### Option A: Complete Host Isolation

Copy all repository files into the Docker container, run commands, and copy the modified files back to the host when finished.

- **Pros**: 100% isolation.
- **Cons**: High latency, complex state syncing, risk of out-of-sync edits if the process crashes.

### Option B: Mount Workspace with Local Editing & Sandbox Execution (Chosen)

Mount the host workspace directory directly into the Docker sandbox at `/workspace` and configure the agent's tool set:

1. **File Operations** (`read`, `write`, `edit`, `grep`, `find`) execute on the host workspace files (which instantly syncs with the container mount).
2. **Shell Commands** (tests, compile, run) execute _exclusively_ inside the container sandbox using `sandbox_run_command`.

- **Pros**: Direct and fast file edits, no complex sync logic, 100% security for arbitrary script execution.
- **Cons**: Malicious file writes can still happen, but execution remains strictly sandboxed.

## Decision

We adopted **Option B**. The CLI harness disables the default host `bash` tool and exposes a custom `sandbox_run_command` tool running inside the container. This provides a balance of development efficiency and execution safety.
