# Modules / Services Rules

**Purpose:** This directory orchestrates the core business logic and workflows of the application.

## Responsibilities
- Implement use cases and features (e.g., "Warm Planner Loop", "Ralph Execution").
- Coordinate between the `domain` entities and `infrastructure` dependencies.

## What Belongs Here
- `*.service.ts`, `*.controller.ts`, `*.handler.ts`
- Feature-specific logic grouped by bounded contexts (e.g., `/planner`, `/developer`).

## What Does NOT Belong Here
- Raw API fetch calls or direct database driver usages (use `infrastructure` interfaces instead).
- UI rendering or presentation logic.

## Architectural Boundaries
- **Dependency Direction:** Modules depend on `src/domain` (for data structures) and `src/infrastructure` (for execution context).
- Modules should expose clear, explicit interfaces for other modules to consume.

## Preferred Patterns (Interfaces)
- **Business Logic Ownership:** Modules own the decision-making process.
- **Orchestration Boundaries:** Inject dependencies (like a logger or sandbox client) rather than instantiating them directly.
- **Error Handling:** Return structured results or specific domain errors, do not just `throw new Error('failed')`.

---

### BAD EXAMPLE ❌
```typescript
import fetch from 'node-fetch'; // VIOLATION: Raw infrastructure dependency

export class PlannerService {
  async runPlan(prompt: string) {
    // VIOLATION: Hardcoded external API call inside business logic
    const res = await fetch('https://api.langfuse.com/traces', { method: 'POST' });
    return res.json(); 
  }
}
```

### GOOD EXAMPLE ✅
```typescript
import { PlanEntity } from '../../domain/plan.entity';
import { TelemetryClient } from '../../infrastructure/telemetry.interface';

export class PlannerService {
  constructor(private telemetry: TelemetryClient) {} // Injected infrastructure

  async runPlan(prompt: string): Promise<PlanEntity> {
    this.telemetry.trace('start_plan', { prompt });
    // ... orchestrate logic using domain types ...
    return { id: '123', content: '...', approved: false };
  }
}
```

## Local Verification
- Check that business logic uses dependency injection (or interface wrappers) for I/O.

[<- Back to Global Architecture](../../ARCHITECTURE.md)
