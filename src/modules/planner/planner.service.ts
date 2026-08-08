import type { ModelRuntime } from '@earendil-works/pi-coding-agent';
import * as fs from 'fs';
import * as path from 'path';

export class PlannerService {
  private session: any;
  private modelRuntime: ModelRuntime | null = null;
  private workspacePath: string;

  constructor(workspacePath: string = process.cwd()) {
    this.workspacePath = workspacePath;
  }

  /**
   * Initializes the warm planner agent session.
   */
  public async initialize(bindTelemetry?: (session: any) => void): Promise<void> {
    if (this.session) return; // Already warm in memory

    const { ModelRuntime, DefaultResourceLoader, getAgentDir, createAgentSession, SessionManager } =
      await eval("import('@earendil-works/pi-coding-agent')");

    this.modelRuntime = await ModelRuntime.create();

    // We use a custom system prompt override to define the Planner's goal
    const loader = new DefaultResourceLoader({
      cwd: this.workspacePath,
      agentDir: getAgentDir(),
      systemPromptOverride: () =>
        `You are the Omniloop Planner Agent. Your job is to analyze the user's request and create a detailed implementation plan.
         You must write the plan to the file plan.md in the root of the workspace.
         
         The plan must include:
         1. Goal description
         2. Key files and proposed changes (grouped by component)
         3. Verification plan (automated tests and manual verification)
         
         Do NOT start writing code or executing the implementation. Focus ONLY on planning.`,
    });
    await loader.reload();

    const { session } = await createAgentSession({
      cwd: this.workspacePath,
      modelRuntime: this.modelRuntime,
      tools: ['read', 'write', 'edit'], // Planner only needs file access, not bash execution
      sessionManager: SessionManager.inMemory(), // Warm in memory
      resourceLoader: loader,
    });

    this.session = session;

    if (bindTelemetry) {
      bindTelemetry(session);
    }
  }

  /**
   * Generates the initial plan based on a task.
   */
  public async generatePlan(task: string, bindTelemetry?: (session: any) => void): Promise<string> {
    await this.initialize(bindTelemetry);

    // Prompt the planner
    await this.session.prompt(
      `Create an implementation plan for the following task: "${task}". Write the output to plan.md in the workspace.`
    );

    // Read the plan written to plan.md
    const planPath = path.join(this.workspacePath, 'plan.md');
    if (fs.existsSync(planPath)) {
      return fs.readFileSync(planPath, 'utf8');
    }

    throw new Error('Planner failed to write plan.md to the workspace.');
  }

  /**
   * Revises the plan based on feedback from the Critique agent.
   */
  public async revisePlan(feedback: string): Promise<string> {
    if (!this.session) {
      throw new Error('Planner session is not initialized.');
    }

    // Pass the critique feedback as a follow-up prompt
    await this.session.prompt(
      `The critique agent reviewed the draft plan and provided the following feedback:\n\n${feedback}\n\nPlease revise plan.md to address all feedback points.`
    );

    const planPath = path.join(this.workspacePath, 'plan.md');
    if (fs.existsSync(planPath)) {
      return fs.readFileSync(planPath, 'utf8');
    }

    throw new Error('Planner failed to update plan.md in the workspace.');
  }

  public getSession(): any {
    return this.session;
  }
}
