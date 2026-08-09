# Architecture

This document defines the code placement, boundaries, and structure of the repository. Do not duplicate these rules in other documents.

## Directory Tree

```
├── .agents/          # Workspace-specific AI configurations
├── docs/             # Tier 2 detailed documentation
├── prompts/          # Developer agent system and user prompt templates
├── resources/        # Raw references and the in-house local agent folder (pi-agent)
├── src/              # Application source code
│   ├── cli/          # Command-line interface entry points
│   ├── domain/       # Core business entities and interfaces
│   ├── infrastructure/# External platform integrations
│   ├── modules/      # Domain-specific logic and services
│   └── utils/        # Shared pure functions and helpers
├── test/             # Sandbox execution workspace (agent-generated output; git-ignored except task fixtures)
└── tests/            # Unit test suites
```

## File Placement Decisions & Responsibilities

| Directory             | Responsibility / Placement Rule                               | Examples                                       |
| --------------------- | ------------------------------------------------------------- | ---------------------------------------------- |
| `src/cli/`            | Command-line interface parsing and app lifecycle.             | `index.ts`                                     |
| `src/domain/`         | Core types, interfaces, and entities. No I/O or side-effects. | `session.types.ts`, `template.entity.ts`, `prompt.types.ts` |
| `src/infrastructure/` | Wrappers & adapters for 3rd-party services and APIs.          | `langfuse.integration.ts`, `docker.service.ts` |
| `src/modules/`        | Bounded business context logic and service orchestration.     | `planner/planner.service.ts`                   |
| `src/utils/`          | Reusable pure utility functions and formatting helpers.       | `project.util.ts`, `prompt.util.ts`            |
| `prompts/`            | Markdown prompt templates for each agent role.                | `developer.system.md`, `developer.user.md`     |
| `resources/`          | Raw reference materials and local agent configuration. Contains the in-house extension packages. | `pi-agent/npm/...`                          |
| `test/`               | Sandbox execution workspace. All agent output is git-ignored. Task fixture files (e.g., `dummy-tasks.json`) are tracked. | `dummy-tasks.json`                    |
| `tests/`              | Unit, integration, and end-to-end test suites.                | `planner.service.test.ts`                      |

## Layer Constraints & Coding Contracts

### Domain Layer
- **Purity:** Define only types, interfaces, and immutable data structures. Absolutely no I/O operations (database, network, filesystem).
- **Isolation:** The `domain` layer lies at the center of the dependency graph; it must depend on *nothing* else in the repository.
- **Conventions:** Small, focused contracts. Use explicit types, avoiding `any`.

### Utilities Layer
- **Purity:** Functions must be pure (same input = same output, zero side-effects). Accessing environment variables, network, or filesystem is forbidden here.
- **Independence:** Utilities depend on standard language libraries only. They must not import from any other directory in `src/`.
- **Testability:** Every utility should be mock-free and completely deterministic (easy to test without setup/teardown).

### Testing Layer
- **Isolation:** Tests are allowed to import from any folder in `src/` but must isolate dependencies using mocks or dependency injection.
- **Determinism:** Tests must be deterministic. Do not query live networks, read local user configs, or rely on system-time changes. Mocks must isolate external services.
- **Coverage & Scope:** Keep tests focused (one behavior per block). Name them descriptively. Tests must run fully offline.

## Module Boundaries

- **Encapsulation:** Modules inside `src/modules/` must keep their internal state private and only expose explicit, public service classes or handler interfaces.
- **Independence:** Modules should not tightly couple with each other. If module A needs functionality from module B, inject module B's service interface.

## Dependency Direction

All imports must flow in a single direction to prevent circular dependencies and maintain isolation:
`cli` ➔ `modules` ➔ `infrastructure` & `domain` ➔ `utils`
- `domain` must have zero internal imports to other folders (it is the center of the graph).
- `utils` must not import from any other folder within `src/` (they are generic/pure).

## Ownership Rules

- **State & Data Ownership:** The `modules` layer owns runtime state. Shared database or external state schemas are defined in `domain`, but the orchestration of how that state changes is owned strictly by the corresponding service in `modules`.
- **Logic Isolation:** Business rules and decision-making logic belong in `modules`. Raw driver logic, socket management, or specific REST SDKs are strictly owned by `infrastructure`.

## Integration Boundaries

- **Anti-Leakage Adapters:** All external platforms (e.g. Langfuse, Docker CLI) must be wrapped inside `infrastructure` adapters.
- **Contract Mapping:** The adapters must map 3rd-party shapes/exceptions into `domain` interfaces or throw structured domain errors. No raw 3rd-party exceptions or models should bleed into `modules` or `cli`.
- **Prompt Versioning:** Versioned prompts are fetched from Langfuse at CLI startup via `LangfuseIntegration.preFetchPrompts()`. The fetched `DomainPrompt` objects are cached in-memory and injected into service constructors as a dependency. Services resolve prompts synchronously from the cache at runtime; network fallback to local files is handled transparently inside the infrastructure layer.

## Principles

- **One-Responsibility-Per-File:** Files must do exactly one thing. File size is a primary signal to refactor or split responsibilities.
- **In-House Extensions & Automatic Patching:** Customizations or patches to third-party SDK extensions (like `pi-langfuse`) must be vendored inside `resources/pi-agent/`. To ensure reproducibility and prevent updates from erasing modifications, patches must be applied programmatically using automated scripts (e.g., [copy-extension.js](file:///e:/00_HeadQuaters/50_Projects/omniloop_v2/scripts/copy-extension.js)) executed after compilation.

## Further Reading

- [Architectural Decisions](./docs/decisions/)
- [Project Context](./CONTEXT.md)
