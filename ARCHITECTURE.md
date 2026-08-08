# Architecture

This document defines the code placement and repository structure. Do not duplicate these rules in other documents.

## Directory Tree

```
├── .agents/          # Workspace-specific AI configurations
├── docs/             # Tier 2 detailed documentation
├── resources/        # External resources and raw references
├── src/              # Application source code
│   ├── cli/          # Command-line interface entry points
│   ├── domain/       # Core business entities and interfaces
│   ├── infrastructure/# External platform integrations (e.g., Langfuse, Docker)
│   ├── modules/      # Domain-specific logic and services
│   └── utils/        # Shared pure functions and helpers
└── tests/            # Test suites
```

## Responsibilities

| Directory             | Responsibility                                                | Examples                                       |
| --------------------- | ------------------------------------------------------------- | ---------------------------------------------- |
| `src/cli/`            | Command-line interface entry points.                          | `index.ts`                                     |
| `src/domain/`         | Types, interfaces, and core domain entities. No side-effects. | `session.entity.ts`, `plan.type.ts`            |
| `src/infrastructure/` | Wrappers for 3rd-party services and APIs.                     | `langfuse.integration.ts`, `docker.service.ts` |
| `src/modules/`        | Business logic grouping related features.                     | `planner/planner.service.ts`                   |
| `src/utils/`          | Reusable generic logic and formatters.                        | `logger.util.ts`, `string.util.ts`             |
| `tests/`              | Unit, integration, and e2e test files.                        | `planner.test.ts`                              |

## Principles

- **One-Responsibility-Per-File:** Files must do one thing. File size is a signal to review responsibility.
- **Module Boundaries:** Modules in `src/modules/` should encapsulate their internal state and expose explicit interfaces.
- **Dependency Direction:** `modules` can depend on `domain` and `infrastructure`. `domain` depends on nothing.

## Further Reading

- [Architectural Decisions](./docs/decisions/)
- [Project Context](./CONTEXT.md)
