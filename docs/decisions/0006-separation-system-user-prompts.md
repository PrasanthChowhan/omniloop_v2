# ADR 0006: Separation of System and User Prompts

## Context
In `omniloop`, we orchestrate autonomous agent roles (Planner, Critique, Developer, Extractor) to accomplish software engineering tasks. Each agent requires:
1. Behavioral guidelines, roles, constraints, output schemas, and security boundaries.
2. Dynamic input parameters such as the user's task, codebase files, or feedback.

We need to decide whether to represent these roles using unified dynamic prompts (constructing the prompt dynamically inside the CLI and sending it as a single request payload) or to rigidly separate system and user prompts into distinct entities.

## Options Considered

### Option A: Unified Dynamic Prompt Construction
In this approach, instructions, format constraints, and task-specific parameters are compiled dynamically at runtime into a single user message or a dynamically generated system prompt.

* **Pros**:
  * Fewer configuration files to maintain in the repository.
  * Simple one-shot prompt composition logic inside services.
* **Cons**:
  * **Invalidates LLM Prompt Caching**: Modern LLM APIs (e.g., Google Gemini, Anthropic Claude, OpenAI) cache prompts based on prefix-tree hashes. If dynamic task parameters (like the user request, which varies every invocation) are mixed into the main prompt, the cache is invalidated. This leads to redundant token processing on every execution, increasing latency and API costs.
  * **Degraded Multi-turn Agent Interaction**: Agent workflows (like the Planner-Critique loop) require conversational history. If system guidelines are modified or dynamically mixed in, session management becomes complex because the core system rules (which should remain immutable across chat turns) are coupled with the conversation turn content.
  * **Instruction Drift & Prompt Injection Vulnerability**: Modern models are specifically trained on role segregation. When guidelines are mixed directly with dynamic user content in a single role format, the LLM is more prone to ignoring format constraints ("instruction drift") or being hijacked by instructions contained within the user code/input ("prompt injection").

### Option B: Separated System and User Prompts (Chosen)
This approach explicitly splits the prompt into two distinct roles:
1. **System Prompt (`*.system.md`)**: A static, cacheable file defining the agent's persona, operational rules, tool access constraints, and required output format.
2. **User Prompt (`*.user.md`)**: A lightweight template defining only the dynamic variables of the current task.

These are mapped to the corresponding LLM API roles (`system`/`developer` vs `user`).

* **Pros**:
  * **Optimal Cache Hits**: The system prompt remains identical across runs, allowing the LLM provider to cache the entire block of rules and tools. Only the tiny user prompt is billed as new tokens.
  * **Clean Conversational State**: A single session can be initialized once with the system prompt, and multiple subsequent turns (e.g. feedback, retries) can be appended as user messages without repeating or mutating the core rules.
  * **Strict Instruction Following**: Leverages the LLM's reinforcement learning from human feedback (RLHF) alignment, where the system role is given higher priority over input data processing.
  * **Configuration Modularity**: Enables workspace overrides. Users can override agent behaviors by writing a custom prompt in their local project directory (`prompts/planner.system.md`), which is resolved dynamically by the prompt utility.
* **Cons**:
  * Slightly higher file footprint (two files per agent).

## Decision
We adopted **Option B**. Each agent service initializes its session with a static system prompt loaded via the resource loader (`systemPromptOverride`) and prompts the agent using a rendered user template. This architecture guarantees low-latency executions, safe instruction adherence, and modular extensibility.
