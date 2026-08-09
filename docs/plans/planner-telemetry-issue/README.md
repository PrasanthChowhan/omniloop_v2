# Task Plan: Resolving Planner Telemetry Failure

This document serves as a persistent record of the telemetry-related planner failure issue, detailing the current status, what has been attempted, what failed, and the blueprint for resolving the issue in future sessions.

## 1. Problem Description

When running `omniloop` with telemetry tracing enabled via the `--trace` flag, the Planning phase aborts immediately during initial plan generation:

```bash
omniloop "create a tick tac toe game using html css" --stream --no-edit --plan --trace
>> 
Workspace directory: C:\Users\prash\Downloads\New folder (2)

--- Phase 1: Planning & Critique ---
Generating initial plan draft...

Error: Planner failed to write plan.md to the workspace.
Flushing and shutting down telemetry...
```

- **Symptom 1**: The uploader previously returned an HTTP `207 Multi-Status` uploader error because the Langfuse backend was running in `events_only` write mode (which rejects legacy `span-update` and `generation-create` events).
- **Symptom 2**: The planner fails to write `plan.md` to the workspace.
- **Symptom 3**: When tracing is *disabled* (omitting `--trace`), the planner succeeds completely and writes `plan.md`.
- **Symptom 4**: Under Langfuse v4, trace-level input and output fields in the Langfuse dashboard are empty because they are deprecated in favor of observation-level (spans/generations) input and output attributes.

---

## 2. Telemetry & Extension Architecture

The project implements tracing at two levels:

1. **CLI Level**:
   - Configured in [src/infrastructure/langfuse.integration.ts](file:///e:/00_HeadQuaters/50_Projects/omniloop_v2/src/infrastructure/langfuse.integration.ts).
   - Listens to the `AgentSession` event stream and sends traces to Langfuse using the official `langfuse` JS SDK client.

2. **Agent / Sandbox Level**:
   - Uses the `pi-langfuse` extension inside `resources/pi-agent/npm/node_modules/pi-langfuse`.
   - The agent SDK runtime automatically loads this extension to instrument LLM provider calls using OpenTelemetry (OTel), registering a `LangfuseSpanProcessor` and `BasicTracerProvider`.

---

## 3. What We Have Done

We have taken several steps to clean up the environment and address the telemetry ingestion problems:

### A. Configured Langfuse Server to Dual-Write Mode
We updated the self-hosted Langfuse server's environment configuration in [docker-compose.yml](file:///E:/00_HeadQuaters/60_Code/tools/langfuse/docker-compose.yml):
- Changed `LANGFUSE_MIGRATION_V4_WRITE_MODE` to `dual`.
- Recreated and restarted the backend container instances.
- **Result**: The HTTP `207` uploader rejection error is resolved. The server now accepts v3-style telemetry event types.

### B. Uninstalled the Global Telemetry Extension
To prevent the Pi Agent SDK from loading a stale, unpatched version of the telemetry package:
- Executed `npm uninstall pi-langfuse` inside the global directory (`C:\Users\prash\.pi\agent\npm`).
- **Result**: The SDK is forced to load the patched extension from the local `resources/pi-agent` folder.

### C. Mapped Input/Output to Observations for V4 Compatibility
We updated [src/infrastructure/langfuse.integration.ts](file:///e:/00_HeadQuaters/50_Projects/omniloop_v2/src/infrastructure/langfuse.integration.ts):
- Added a `prompts` map to hold the task description.
- Set the `input` on the root Trace and the `Agent Turn` Span.
- Mapped `input` and `output` directly on the `"LLM Response"` Generation and updated the `"Agent Turn"` Span output.
- Captured the final assistant message in `agent_end` to update the overall Trace output.
- **Result**: Trace-level and observation-level inputs/outputs are populated correctly, maintaining compatibility with both Langfuse v3 and v4 dashboards.

---

## 4. Current Status & Failure Analysis

Despite fixing the server-side ingestion and updating the event mappings, **the planner still fails to write `plan.md` when `--trace` is enabled.**

### Why does it fail?
Since the uploader error is now resolved and traces are being captured, the `Error: Planner failed to write plan.md to the workspace` must be caused by a failure inside the agent session runtime during execution:

1. **OTel Export Failure/Blocking**: When `--trace` is enabled, the OpenTelemetry client is active. If the `LangfuseSpanProcessor` or OTel exporter blocks the thread, times out, or throws an unhandled rejection *during* the LLM call, the agent turn aborts before invoking the tool to write `plan.md`.
2. **Telemetry Event Hook Rejection**: The `session.prompt(...)` execution might be encountering an unhandled error inside the Pi SDK's internal event loop when dispatching hooks to `LangfuseIntegration` or `pi-langfuse`.

---

## 5. Root Cause & Resolution

Through detailed session message logging, we found the root cause:
- **Root Cause**: The local model (`google/gemma-4-12b-qat`) running in Ollama/LM Studio was failing to invoke the `write` tool with the required arguments. Specifically, after thinking and generating a long plan, it invoked the `write` tool with the `content` parameter but **omitted the `path` parameter** completely:
  ```json
  "type": "toolCall",
  "name": "write",
  "arguments": {
    "content": "# Tic-Tac-Toe Implementation Plan..."
  }
  ```
  This caused the Pi SDK tool validator to return a validation error to the model: `Validation failed for tool "write": - path: must have required properties path`.
- **Resolution**: We modified the planner system prompt template in [prompts/planner.system.md](file:///e:/00_HeadQuaters/50_Projects/omniloop_v2/prompts/planner.system.md) to add an explicit operational directive telling the model:
  > *You MUST write your response to "plan.md" in the workspace by calling the "write" tool with both the "path" parameter (set to "plan.md") and the "content" parameter (containing your plan).*
  This guides the local LLM to consistently formulate the correct multi-argument JSON payload.

