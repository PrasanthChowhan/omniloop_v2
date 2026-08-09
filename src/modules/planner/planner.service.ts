import type { ModelRuntime } from '@earendil-works/pi-coding-agent';
import * as fs from 'fs';
import * as path from 'path';
import { loadPrompt, renderPrompt } from '../../utils/prompt.util';
import { getAgentModule, getModelRuntime } from '../../infrastructure/agent.module';

export class PlannerService {
  private session: any;
  private modelRuntime: ModelRuntime | null = null;
  private workspacePath: string;
  private useWorkspaceResources: boolean;

  constructor(workspacePath: string = process.cwd(), useWorkspaceResources: boolean = false) {
    this.workspacePath = workspacePath;
    this.useWorkspaceResources = useWorkspaceResources;
  }

  /**
   * Initializes the warm planner agent session.
   */
  public async initialize(bindTelemetry?: (session: any) => void): Promise<void> {
    if (this.session) return; // Already warm in memory

    const { DefaultResourceLoader, createAgentSession, SessionManager } =
      await getAgentModule();

    this.modelRuntime = await getModelRuntime();

    const codebaseRoot = path.resolve(__dirname, '../../..');
    const localAgentDir = path.join(codebaseRoot, 'resources/pi-agent');

    // We use a custom system prompt override to define the Planner's goal
    const loader = new DefaultResourceLoader({
      cwd: this.workspacePath,
      agentDir: localAgentDir,
      systemPromptOverride: () => loadPrompt(this.workspacePath, 'planner.system.md'),
      noContextFiles: !this.useWorkspaceResources,
      noSkills: !this.useWorkspaceResources,
      noPromptTemplates: !this.useWorkspaceResources,
      noThemes: !this.useWorkspaceResources,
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
    const plannerUserPrompt = loadPrompt(this.workspacePath, 'planner.user.md');
    const userPrompt = renderPrompt(plannerUserPrompt, { task });
    await this.session.prompt(userPrompt);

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
