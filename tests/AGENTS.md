# Testing Rules

**Purpose:** This directory ensures the reliability of the system through automated verification.

## Responsibilities
- Unit tests, integration tests, and end-to-end tests.

## What Belongs Here
- `*.test.ts`, `*.spec.ts`, test fixtures, mocks, and setup files.

## What Does NOT Belong Here
- Production application code.

## Architectural Boundaries
- Tests are allowed to import from any directory inside `src/`.

## Preferred Patterns (Interfaces)
- **Test Scope:** One behavior per test block (`it` or `test`). Name tests descriptively.
- **Determinism:** Tests must not rely on current time, random numbers (unless seeded), or external live networks.
- **Fixture Strategy:** Use reusable fixture factories rather than hardcoding complex objects in every file.

---

### BAD EXAMPLE ❌
```typescript
import { PlannerService } from '../src/modules/planner/planner.service';

describe('Planner', () => {
  it('does everything', async () => {
    // VIOLATION: Calling live external APIs
    const service = new PlannerService(); 
    const result1 = await service.runPlan('test');
    expect(result1).toBeTruthy();
    // VIOLATION: Multiple behaviors in one test block
    const result2 = await service.executePlan(result1);
    expect(result2).toBeFalsy();
  });
});
```

### GOOD EXAMPLE ✅
```typescript
import { PlannerService } from '../src/modules/planner/planner.service';
import { MockTelemetryClient } from './mocks/telemetry.mock';

describe('PlannerService', () => {
  let service: PlannerService;
  
  beforeEach(() => {
    // Isolated dependencies
    service = new PlannerService(new MockTelemetryClient());
  });

  it('should return a drafted plan when given a valid prompt', async () => {
    const result = await service.runPlan('test prompt');
    expect(result.id).toBeDefined();
    expect(result.approved).toBe(false);
  });
});
```

## Local Verification
- Ensure that `npm test` can run fully offline without failing.

[<- Back to Global Architecture](../../ARCHITECTURE.md)
