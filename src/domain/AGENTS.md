# Domain Layer Rules

**Purpose:** This directory contains the pure business entities and interfaces that define the core of the system.

## Responsibilities
- Define types, interfaces, and immutable data structures.
- Act as the absolute center of the architectural dependency graph.

## What Belongs Here
- `*.entity.ts`, `*.type.ts`, `*.interface.ts`
- Pure data validation logic directly related to entity boundaries.

## What Does NOT Belong Here
- External I/O (Database calls, File system access, Network requests).
- References to specific libraries or frameworks (e.g., Express, Langfuse, Docker).
- Dependencies on `src/modules`, `src/infrastructure`, or `src/utils`.

## Architectural Boundaries
- **Dependency Direction:** The `domain` layer depends on *nothing*. All other layers depend on the `domain`.

## Preferred Patterns (Interfaces)
- Keep interfaces small and focused.
- Use explicit types (avoid `any`).

---

### BAD EXAMPLE ❌
```typescript
import { db } from '../infrastructure/database'; // VIOLATION: Depends on infrastructure
import { logError } from '../utils/logger'; // VIOLATION: Depends on utils

export class UserEntity {
  id: string;
  name: string;

  async save() { // VIOLATION: Side effect/IO in domain
    try {
      await db.save(this);
    } catch(e) {
      logError(e);
    }
  }
}
```

### GOOD EXAMPLE ✅
```typescript
export interface UserEntity {
  id: string;
  name: string;
  createdAt: Date;
}

export type UserId = UserEntity['id'];
```

## Local Verification
- Ensure `import` statements only reference other files within `src/domain/`.

[<- Back to Global Architecture](../../ARCHITECTURE.md)
