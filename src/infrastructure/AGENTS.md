# Infrastructure Layer Rules

**Purpose:** This directory abstracts away all 3rd-party platforms, APIs, and environment-specific I/O.

## Responsibilities
- Wrap external SDKs (Langfuse, Pi Agent SDK, Docker).
- Implement adapters for interfaces defined in the `modules` or `domain` layer.
- Handle low-level network errors and parsing.

## What Belongs Here
- `*.integration.ts`, `*.adapter.ts`, `*.client.ts`
- Database connections, API clients, file system wrappers.

## What Does NOT Belong Here
- Business logic or domain rules.
- State management that dictates *how* the application behaves.

## Architectural Boundaries
- **Dependency Direction:** Infrastructure depends on 3rd-party libraries and standard libraries (`fs`, `http`). It implements boundaries that `modules` consume.

## Preferred Patterns (Interfaces)
- Keep wrappers thin. Convert 3rd-party shapes into our internal `domain` shapes as early as possible.
- Explicitly handle and wrap network/I/O errors before returning them to the module layer.

---

### BAD EXAMPLE ❌
```typescript
import { Docker } from 'dockerode';

export class SandboxClient {
  async execute(cmd: string) {
    const docker = new Docker();
    // VIOLATION: Business logic leaking into infrastructure
    if (cmd.includes('rm -rf')) { 
      throw new Error("Malicious command blocked");
    }
    return docker.run('node', [cmd]);
  }
}
```

### GOOD EXAMPLE ✅
```typescript
import { Docker } from 'dockerode';
import { SandboxResult } from '../../domain/sandbox.type';

export class SandboxClient {
  private docker: Docker;
  
  constructor() {
    this.docker = new Docker();
  }

  // Thin wrapper, returns domain-compatible type. Business logic/validation happens in the Module.
  async execute(cmd: string): Promise<SandboxResult> {
    try {
      const output = await this.docker.run('node', [cmd]);
      return { success: true, output: output.toString() };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }
}
```

## Local Verification
- Ensure there is no decision-making logic related to the user's intent in this directory.

[<- Back to Global Architecture](../../ARCHITECTURE.md)
