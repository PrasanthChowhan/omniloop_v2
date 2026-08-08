# AI Operating Instructions

## Project Summary
This repository contains `omniloop`, a robust Node.js/TypeScript harness designed to run autonomous software engineering agents utilizing the Pi Agent SDK and Langfuse telemetry.

## Commands
- **Development / Run:** `npm run dev`
- **Lint:** `npm run lint`
- **Type Check:** `npm run type-check`
- **Test:** `npm test`

## Rules
- **One Responsibility:** One responsibility per file. 
- **No Duplication:** Before creating any utility, helper, or service, search the project. Reuse existing logic. Never copy logic across modules.
- **Progressive Disclosure:** Do not place explanations here. Detailed topics are represented by links.

## Ask Before Changing
Require human approval before:
- Modifying configuration files (e.g. `package.json`, `tsconfig.json`)
- Installing new dependencies
- Changing build systems or package managers
- Restructuring top-level directories
- Introducing new architectural patterns
- Deleting files
- Performing large refactors
- Adding root-level documentation files
- commiting to git

## Verification
Run only the checks that apply to the files you changed:
- Formatting (if formatting rules exist)
- Linting (if linting is configured)
- Type checking or compilation (if applicable)
- Tests relevant to the affected area (or the full test suite for broad changes)

## Deeper Documentation
- [Architecture Details](./ARCHITECTURE.md)
- [Product Context](./CONTEXT.md)
- [System Design](./SYSTEM_DESIGN.md)
- [Documentation Folder](./docs/README.md)
