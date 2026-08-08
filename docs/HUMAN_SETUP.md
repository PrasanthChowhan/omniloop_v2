# Human Setup Guide

Welcome to the `omniloop` project. This guide explains how to manage the repository and maintain its AI-friendly operating system.

## Before the first AI coding session
- Review the [ARCHITECTURE.md](../ARCHITECTURE.md).
- Fill in any missing details in [CONTEXT.md](../CONTEXT.md).
- Ensure the [SYSTEM_DESIGN.md](../SYSTEM_DESIGN.md) reflects current runtime constraints.
- Review [AGENTS.md](../AGENTS.md) to understand AI operating rules.
- Create the initial commit before starting the session.

## During development
- **Prevent duplicated utilities:** Ensure AI agents are aware of existing helpers in `src/utils/`.
- **Keep AGENTS.md short:** This is Tier 0 documentation and should load fast. 
- **Update Architecture when structure changes:** If a new directory is added, update [ARCHITECTURE.md](../ARCHITECTURE.md).
- **Progressive Disclosure:** Move detailed, one-off explanations into `docs/`. 
- **Replace repeated text with links:** This reduces AI token usage and prevents conflicting definitions.

## After each session
- Verify architecture documentation still matches the codebase.
- Remove stale documentation.
- Promote repeated decisions or patterns into `docs/decisions/`.
- Ensure documentation still follows progressive disclosure rules.

## Why this matters
Using linked documentation instead of giant monolithic READMEs keeps AI context windows lean, reduces token costs, and improves long-term maintainability by ensuring there is only one canonical source of truth for any topic.
