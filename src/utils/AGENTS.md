# Utilities / Helpers Rules

**Purpose:** This directory provides shared, highly generic, and pure functions used across the application.

## Responsibilities
- String formatting, date parsing, generic mathematical operations.

## What Belongs Here
- `*.util.ts`, `*.helper.ts`
- Code that could theoretically be extracted into an open-source library because it lacks business context.

## What Does NOT Belong Here
- Anything that makes network requests or reads from the file system.
- Anything importing from `src/modules` or `src/infrastructure`.

## Architectural Boundaries
- **Dependency Direction:** Utilities depend on standard libraries only. Other layers can depend freely on `utils`.

## Preferred Patterns (Interfaces)
- **Purity Expectations:** Functions must be pure (given the same input, always return the same output, with no side effects).
- **Defensive Programming:** Handle `null`, `undefined`, and edge cases gracefully.
- **Reuse:** ALWAYS search this directory before creating a new utility.

---

### BAD EXAMPLE ❌
```typescript
export function getEnvOrThrow(key: string): string {
  // VIOLATION: Accesses global state / side effects
  const val = process.env[key]; 
  if (!val) throw new Error('Missing key');
  return val;
}
```

### GOOD EXAMPLE ✅
```typescript
// Pure, defensive, deterministic
export function formatList(items: string[] | undefined): string {
  if (!items || items.length === 0) return '';
  return items.map(i => i.trim().toLowerCase()).join(', ');
}
```

## Local Verification
- Verify that every function in this folder can be unit tested without requiring a mock or stub.

[<- Back to Global Architecture](../../ARCHITECTURE.md)
