# Architectural Decisions

This directory contains records of significant architectural decisions (ADRs) for the `omniloop` project.

When a decision is made that impacts the [ARCHITECTURE.md](file:///e:/00_HeadQuaters/50_Projects/omniloop_v2/ARCHITECTURE.md) or [SYSTEM_DESIGN.md](file:///e:/00_HeadQuaters/50_Projects/omniloop_v2/SYSTEM_DESIGN.md), document the context, options considered, and the final decision here. Avoid repeating the decision rationale in the root documents.

---

## Table of Contents

### 📦 Sandbox & Environment
- **[ADR 0001: Docker Sandbox Mount Strategy](file:///e:/00_HeadQuaters/50_Projects/omniloop_v2/docs/decisions/0001-docker-sandbox-mount-strategy.md)**  
  Defines the file-mounting strategy to ensure safe reading and writing of host workspace files inside isolated Docker containers.
- **[ADR 0002: Project-Language Auto-Detection](file:///e:/00_HeadQuaters/50_Projects/omniloop_v2/docs/decisions/0002-project-language-auto-detection.md)**  
  Outlines the project-agnostic runtime auto-detection logic to spin up the appropriate container environment (Node.js, Python, Go, etc.) dynamically.

### 📊 Telemetry & Observability
- **[ADR 0004: Langfuse Telemetry Isolation](file:///e:/00_HeadQuaters/50_Projects/omniloop_v2/docs/decisions/0004-langfuse-telemetry-isolation.md)**  
  Resolves data corruption issues in concurrent agent stages by introducing session-ID mapped spans and clean exit flush handlers.
- **[ADR 0005: Local Telemetry Setup and Crash Fix](file:///e:/00_HeadQuaters/50_Projects/omniloop_v2/docs/decisions/0005-local-telemetry-setup.md)**  
  Decouples the CLI from global computer dependencies and introduces fallback isolation to prevent local telemetry issues from crashing the agent harness.
- **[ADR 0007: Langfuse Prompt Versioning via Pre-fetch and DI](file:///e:/00_HeadQuaters/50_Projects/omniloop_v2/docs/decisions/0007-langfuse-prompt-versioning.md)**  
  Introduces a startup pre-fetch strategy to resolve Langfuse versioned prompts synchronously inside `DefaultResourceLoader` callbacks and link each generation trace to its exact prompt version.

### 🤖 Agent Prompts & Interactions
- **[ADR 0006: Separation of System and User Prompts](file:///e:/00_HeadQuaters/50_Projects/omniloop_v2/docs/decisions/0006-separation-system-user-prompts.md)**  
  Splits static persona/guidelines (`*.system.md`) from dynamic user tasks (`*.user.md`) to leverage API prompt caching, prevent instruction drift, and facilitate multi-turn session tracking.

### ⚙️ Module Resolution & Runtime
- **[ADR 0003: Dynamic ESM Import Resolution](file:///e:/00_HeadQuaters/50_Projects/omniloop_v2/docs/decisions/0003-dynamic-esm-import-resolution.md)**  
  Documents how we resolve runtime ES Module import limitations inside a CommonJS TS-Node environment for `@earendil-works/pi-coding-agent`.
