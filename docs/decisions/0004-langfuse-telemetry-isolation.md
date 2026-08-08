# ADR 0004: Langfuse Telemetry Isolation

## Context

The `omniloop` CLI runs through multiple sequential and potentially concurrent stages: Phase 1 (Planning and Critique loops) and Phase 2 (Developer Sandbox Execution).
To meet the observability requirements (R8), we need all sessions, prompts, tool calls, and LLM generations to be traced to Langfuse.
However, storing telemetry state as single class-level instance variables (like `trace` or `currentTurnSpan`) in a singleton-style telemetry wrapper causes overlapping events to corrupt trace data. Furthermore, shutting down the SDK at the end of a single session prevents subsequent stages from emitting telemetry.

## Options Considered

### Option A: Initialize a New Telemetry Instance per Session

Instantiate a new `LangfuseIntegration` wrapper for each stage (e.g., one in `PlannerService`, one in `CritiqueService`, and one in `DeveloperService`).

* **Pros**: Simple isolation of instances.
* **Cons**: Difficult to run global batch flushing/shutdown at CLI termination, leading to un-flushed traces if a service crashes or process exits.

### Option B: Shared Instance with Session-ID Mapping (Chosen)

Instantiate `LangfuseIntegration` once globally in the CLI entry point.
Map traces, turn spans, and tool spans within the integration wrapper by `sessionId`.
Decouple services from the telemetry SDK by passing an optional `bindTelemetry` callback.
Explicitly invoke process-level flushing and teardown via a global `cleanExit` runner on process exit.

* **Pros**: Perfect isolation of sequential and concurrent session traces, clean lifecycle hook, and guaranteed flushing before process exit.
* **Cons**: Services must accept and invoke the optional telemetry binder.

## Decision

We adopted **Option B**. This keeps services loosely coupled and guarantees that all stages are traced with separate and correctly isolated traces in Langfuse.
