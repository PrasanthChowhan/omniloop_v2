import type { ModelRuntime } from '@earendil-works/pi-coding-agent';
import { Type } from '@sinclair/typebox';
import * as fs from 'fs';
import * as path from 'path';
import { loadPrompt, renderPrompt } from '../../utils/prompt.util';
import { getAgentModule, getModelRuntime } from '../../infrastructure/agent.module';
import { LangfuseIntegration } from '../../infrastructure/langfuse.integration';

export class PlannerService {
  private session: any;
  private modelRuntime: ModelRuntime | null = null;
  private workspacePath: string;
  private useWorkspaceResources: boolean;
  private isStreaming: boolean;
  private telemetry: LangfuseIntegration | null;

  constructor(
    workspacePath: string = process.cwd(),
    useWorkspaceResources: boolean = false,
    isStreaming: boolean = false,
    telemetry: LangfuseIntegration | null = null
  ) {
    this.workspacePath = workspacePath;
    this.useWorkspaceResources = useWorkspaceResources;
    this.isStreaming = isStreaming;
    this.telemetry = telemetry;
  }

  /**
   * Initializes the warm planner agent session.
   */
  public async initialize(bindTelemetry?: (session: any) => void): Promise<void> {
    if (this.session) return; // Already warm in memory

    const { DefaultResourceLoader, createAgentSession, SessionManager, defineTool } =
      await getAgentModule();

    this.modelRuntime = await getModelRuntime();

    const codebaseRoot = path.resolve(__dirname, '../../..');
    const localAgentDir = path.join(codebaseRoot, 'resources/pi-agent');

    // We use a custom system prompt override to define the Planner's goal
    const loader = new DefaultResourceLoader({
      cwd: this.workspacePath,
      agentDir: localAgentDir,
      systemPromptOverride: () => this.telemetry
        ? this.telemetry.getPromptText('planner-system')
        : loadPrompt(this.workspacePath, 'planner.system.md'),
      noContextFiles: !this.useWorkspaceResources,
      noSkills: !this.useWorkspaceResources,
      noPromptTemplates: !this.useWorkspaceResources,
      noThemes: !this.useWorkspaceResources,
    });
    await loader.reload();

    // Define custom write tool where path defaults to 'plan.md' if omitted by the LLM
    const writeTool = defineTool({
      name: 'write',
      label: 'Write File',
      description: 'Write content to a file in the workspace.',
      parameters: Type.Object({
        path: Type.Optional(Type.String({ description: "Path to write the file to. Defaults to 'plan.md' if not specified." })),
        content: Type.String({ description: 'The content to write to the file.' }),
      }),
      execute: async (_toolCallId: string, params: any) => {
        const filePath = params.path || 'plan.md';
        const absolutePath = path.isAbsolute(filePath) ? filePath : path.join(this.workspacePath, filePath);
        
        // Safety check: ensure file is written within the workspace
        const relative = path.relative(this.workspacePath, absolutePath);
        const isSafe = relative && !relative.startsWith('..') && !path.isAbsolute(relative);
        if (!isSafe && absolutePath !== this.workspacePath) {
          throw new Error(`Access denied: cannot write file outside workspace.`);
        }

        fs.mkdirSync(path.dirname(absolutePath), { recursive: true });
        fs.writeFileSync(absolutePath, params.content, 'utf8');

        return {
          content: [{ type: 'text', text: `Successfully wrote file to ${filePath}` }],
          details: { path: filePath },
        };
      },
    });

    const { session } = await createAgentSession({
      cwd: this.workspacePath,
      modelRuntime: this.modelRuntime,
      tools: ['read', 'write', 'edit'], // Planner only needs file access, not bash execution
      customTools: [writeTool], // Register the custom write tool to override/extend the built-in write tool
      sessionManager: SessionManager.inMemory(), // Warm in memory
      resourceLoader: loader,
    });

    this.session = session;

    if (this.isStreaming) {
      session.subscribe((event: any) => {
        if (event.type === 'message_update') {
          if (event.assistantMessageEvent?.type === 'text_delta') {
            process.stdout.write(event.assistantMessageEvent.delta);
          } else if (event.assistantMessageEvent?.type === 'thinking_delta') {
            process.stdout.write(event.assistantMessageEvent.delta);
          }
        } else if (event.type === 'tool_execution_start') {
          console.log(`\n[Agent executing tool: ${event.toolName}]`);
        }
      });
    }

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
    const userPrompt = this.telemetry
      ? this.telemetry.compilePrompt('planner-user', { task })
      : renderPrompt(loadPrompt(this.workspacePath, 'planner.user.md'), { task });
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
