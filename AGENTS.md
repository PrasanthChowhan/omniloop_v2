# AI Operating Instructions

## Project Summary
This repository contains `omniloop`, a robust Node.js/TypeScript harness designed to run autonomous software engineering agents utilizing the Pi Agent SDK and Langfuse telemetry.

## Development Commands
- **Run locally (dev):** `npm run dev`
- **Build production bundle:** `npm run build`

## Verification Commands
- **Lint code:** `npm run lint`
- **Type check:** `npm run type-check`
- **Run tests:** `npm test`

## Global Architectural Principles
- **One Responsibility:** One responsibility per file. 
- **No Duplication:** Before creating any utility, helper, or service, search the project. Reuse existing logic. Never copy logic across modules.
- **Progressive Disclosure:** Do not place explanations here. Detailed topics are represented by links.

## Ask Before
Require human approval before:
- Installing dependencies
- Modifying build/configuration files
- Changing package managers
- Changing project structure
- Introducing new architectural patterns
- Deleting files
- Performing large refactors
- Adding new root-level documentation files
- Commiting to git

## Verification
Before concluding, verify only what is relevant to the changes made.
- **Documentation-only changes:** No build, lint, type check, or tests are required.
- **Styling or static asset changes:** Run only checks that could reasonably detect issues in that area.
- **Application code changes:** Run the relevant formatting, linting, type checking, compilation, or tests that are available for the affected scope.
- **Broad architectural or dependency changes:** Run the most comprehensive verification available for the project.

If verification tools are unavailable, not configured, or the change is too small to justify them, explicitly state what was not run and why.
Always summarize what was verified and what was intentionally skipped.

## Reuse First
Before creating a new utility, helper, service, parser, validator, icon, repository, or shared module: search the project first.
Prefer extending existing modules over creating parallel ones.

## Context Loading

This repository uses responsibility-level `AGENTS.md` files.

Before making changes, identify the primary responsibility area affected by the task and load the corresponding `AGENTS.md` if one exists.

Examples:
- Frontend/UI work
- Backend/API work
- Database/schema work
- Infrastructure/deployment work
- Mobile/Desktop work
- Shared platform work

The root `AGENTS.md` contains global rules. Responsibility-level `AGENTS.md` files provide additional constraints for that area and take precedence within their domain.

When a responsibility-level `AGENTS.md` exists, read it before modifying files in that area and follow it alongside the root `AGENTS.md`.

## Tier 1 Documentation Links
- [Architecture Details](./ARCHITECTURE.md)
- [Product Context](./CONTEXT.md)
- [System Design](./SYSTEM_DESIGN.md)
- [Documentation Index](./docs/README.md)
