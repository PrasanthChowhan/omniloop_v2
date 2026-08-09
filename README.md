# Omniloop 🔄

> **Omniloop** is a robust Node.js/TypeScript harness designed to orchestrate and run autonomous software engineering agents utilizing the [Pi Agent SDK](https://github.com/earendil-works/pi-agent-sdk) and [Langfuse](https://langfuse.com) telemetry.

It breaks down complex development goals by running an iterative **Planning & Critique Loop** before executing tasks sequentially in a sandboxed container environment (**Ralph Loop**).

---

## 🚀 Key Features

*   **Warm Planner & Fresh Critique Loop:** Minimizes planning errors and anchoring bias by using a stateful planner agent paired with stateless critique agents.
*   **Decoupled Developer Execution (Ralph Loop):** Isolates the agent's logic ("brain") from sandbox command execution and file edits ("hands").
*   **Sandboxed Environment:** Executes all command-line operations safely inside a containerized sandbox (e.g., Docker).
*   **Langfuse Telemetry:** Deep integration with Langfuse for tracing agent prompts, reasoning, tool execution, and cost metrics.
*   **Local & Small Model Friendly:** Includes options like `--no-edit` specifically to support local or smaller LLMs.

---

## 📦 Global Installation (Run From Anywhere)

To build and run `omniloop` globally on your PC:

### 1. Build the Project
Compile the TypeScript source files to JavaScript:
```bash
npm run build
```

### 2. Link Globally
Link the package globally to your system's Node/NPM bin directory:
```bash
npm link
```
*(Alternatively, you can run `npm install -g .` from the root directory).*

### 3. Run it
Now you can execute the command from any directory on your computer:
```bash
omniloop "Your coding task description here"
```

---

## ⚙️ Configuration & Prerequisites

1.  **Node.js**: Version 18 or higher is required.
2.  **Docker**: Ensure Docker Desktop or a compatible container runtime is running on your machine.
3.  **Environment Variables**: Create a `.env` file in the directory where you launch `omniloop` (or set them globally) with the following parameters:

```env
# Telemetry Tracing (Optional)
LANGFUSE_PUBLIC_KEY="pk-lf-..."
LANGFUSE_SECRET_KEY="sk-lf-..."
LANGFUSE_HOST="https://cloud.langfuse.com"

# Sandbox Docker Configuration (Optional, auto-detects by default)
DOCKER_IMAGE="node:20-alpine"

# Critique Loop Tuning (Default is 5)
MAX_CRITIQUE_LOOPS=5
```

---

## 🛠️ CLI Usage & Options

```bash
omniloop "<task_description>" [options]
omniloop --loop [options]
omniloop --resume [options]
omniloop --plan-file <path> [options]
```

### Options

| Flag | Description |
| :--- | :--- |
| `--plan` | Run only the Planner & Critique loop to generate `plan.md` without execution. |
| `--image <name>` | Specify the Docker sandbox image to use (overrides auto-detection). |
| `--use-workspace-resources` | Enable loading workspace context files (e.g. `AGENTS.md`), skills, and prompt templates (default: off). |
| `--tasks <path>` | Bypass planning. Run the execution loop directly using the specified task list JSON (defaults to `.omniloop/session.json` if flag is present without path). |
| `--loop`, `--resume` | Shortcut to bypass planning and run the execution loop directly using the default task list (`.omniloop/session.json`). |
| `--plan-file <path>` | Bypass planning. Extract tasks from the specified plan markdown file and run the execution loop. |
| `--stream` | Enable token streaming output to print the agent's response in real-time. |
| `--no-edit` | Disable the `edit` tool. Recommended for local/small models that struggle with exact-match file patching. |
| `--trace` | Enable Langfuse telemetry tracing (requires credentials in `.env`). |
| `--help`, `-h` | Show help message. |

---

## 📐 Architecture & Repository Directory Structure

```
├── .agents/           # Workspace-specific AI configurations
├── docs/              # Tier 2 detailed documentation and decisions
├── prompts/           # Developer agent system and user prompt templates
├── resources/         # Local agent configuration & raw references
├── src/               # Application source code
│   ├── cli/           # CLI parsing and entry points (index.ts)
│   ├── domain/        # Core business types and interfaces (no I/O)
│   ├── infrastructure/# External wrappers (Langfuse, Docker)
│   ├── modules/       # Domain-specific services (Planner, Critique, Developer)
│   └── utils/         # Pure functions and utility helpers
├── test/              # Sandbox execution workspace
└── tests/             # Unit and integration test suites
```

> [!NOTE]
> All imports must flow in a single direction to prevent circular dependencies:
> `cli` ➔ `modules` ➔ `infrastructure` & `domain` ➔ `utils`

---

## 📚 Further Reading

For detailed guides, design records, and principles, please refer to:
*   [Architecture Details](./ARCHITECTURE.md)
*   [Product Context](./CONTEXT.md)
*   [System Design](./SYSTEM_DESIGN.md)
*   [Documentation Index](./docs/README.md)
*   [Human Setup Guide](./docs/HUMAN_SETUP.md)
