# ADR 0007: Langfuse Prompt Versioning via Pre-fetch and DI

## Status
Accepted

## Context
Prompts for each agent role (Planner, Critique, Developer, Extractor) were previously loaded synchronously from local Markdown files at service instantiation time. This made it impossible to iterate on prompts without redeploying code, and it prevented tracing which exact prompt version was used for any given LLM generation.

The `DefaultResourceLoader` constructor from `@earendil-works/pi-coding-agent` requires a synchronous `systemPromptOverride` callback. This rules out awaiting asynchronous Langfuse API calls inside the callback.

## Decision
Implement a **pre-fetch and synchronous-lookup** strategy:

1. **Pre-fetch at startup:** After the `LangfuseIntegration` instance is constructed in `cli/index.ts`, call `await telemetry.preFetchPrompts(workspacePath)` before any service is instantiated. This resolves all 8 prompts (4 system + 4 user) in parallel and caches them as `DomainPrompt` objects inside `LangfuseIntegration`.

2. **Synchronous lookup in services:** `systemPromptOverride` and user-prompt loading now call `telemetry.getPromptText(name)` and `telemetry.compilePrompt(name, vars)` respectively — both are synchronous reads from the in-memory cache.

3. **Dependency injection:** `LangfuseIntegration | null` is injected into each service constructor. Services fall back to local file loading when `telemetry` is `null` (Langfuse disabled) or when the cached prompt is empty.

4. **Trace linking:** During the `turn_end` event in `bindSession`, the pre-fetched `rawPromptObject` (the `LangfusePromptClient` instance) is passed to `turnSpan.generation({ prompt: promptObject })`. This links the exact prompt version to each generation trace in the Langfuse dashboard.

5. **Domain contract:** A `DomainPrompt` interface in `src/domain/prompt.types.ts` defines the shape (`name`, `version`, `text`, `compile`, `rawPromptObject`), keeping the infrastructure boundary clean.

6. **Local fallback:** If Langfuse is unreachable or a prompt does not exist, `preFetchPrompts` logs a warning and falls back to reading the local `prompts/*.md` file using the existing `loadPrompt` / `renderPrompt` utility.

## Alternatives Considered

### A: Async `systemPromptOverride`
Make `DefaultResourceLoader` accept an async callback and await the Langfuse fetch lazily.  
**Rejected:** The SDK does not support async callbacks in the constructor.

### B: Fetch once per session at `bindSession` time
Fetch the prompt inside `bindSession` each time a new session is created.  
**Rejected:** Creates a blocking async gap inside a synchronous event subscriber, and causes duplicate network calls for multi-turn agents.

### C: Keep local files as sole source of truth
Leave prompts on disk and iterate by editing files.  
**Rejected:** Prevents version history, A/B testing, and Langfuse dashboard prompt-linking.

## Consequences
- All 8 agent prompts must exist in the Langfuse project under the `production` label, or they will silently fall back to local files.
- Adding a new agent role requires registering a new prompt key in `preFetchPrompts` and `getPromptKeyForTaskName`.
- The `LangfuseIntegration` constructor parameter is now part of the public API surface of all four service classes.

## Further Reading
- [Langfuse Prompt Management Docs](https://langfuse.com/docs/prompts)
- [ADR 0006: Separation of System and User Prompts](file:///e:/00_HeadQuaters/50_Projects/omniloop_v2/docs/decisions/0006-separation-system-user-prompts.md)
- [langfuse.integration.ts](file:///e:/00_HeadQuaters/50_Projects/omniloop_v2/src/infrastructure/langfuse.integration.ts)
- [prompt.types.ts](file:///e:/00_HeadQuaters/50_Projects/omniloop_v2/src/domain/prompt.types.ts)
