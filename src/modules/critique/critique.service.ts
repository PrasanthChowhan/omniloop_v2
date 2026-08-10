import * as path from 'path';
import { CritiqueResult } from '../../domain/session.types';
import { loadPrompt, renderPrompt } from '../../utils/prompt.util';
import { getAgentModule, getModelRuntime } from '../../infrastructure/agent.module';
import { LangfuseIntegration } from '../../infrastructure/langfuse.integration';
import { AgentLogger } from '../../utils/logger.util';

export class CritiqueService {
  private workspacePath: string;
  private useWorkspaceResources: boolean;
  private isStreaming: boolean;
  private telemetry: LangfuseIntegration | null;
  private logger: AgentLogger;

  constructor(
    workspacePath: string = process.cwd(),
    useWorkspaceResources: boolean = false,
    isStreaming: boolean = false,
    telemetry: LangfuseIntegration | null = null,
    logger?: AgentLogger
  ) {
    this.workspacePath = workspacePath;
    this.useWorkspaceResources = useWorkspaceResources;
    this.isStreaming = isStreaming;
    this.telemetry = telemetry;
    this.logger = logger || new AgentLogger(workspacePath);
  }

  /**
   * Instantiates a FRESH Critique session and evaluates the plan.
   */
  public async evaluatePlan(planContent: string, bindTelemetry?: (session: any) => void): Promise<CritiqueResult> {
    const { DefaultResourceLoader, createAgentSession, SessionManager } =
      await getAgentModule();
    const modelRuntime = await getModelRuntime();

    const codebaseRoot = path.resolve(__dirname, '../../..');
    const localAgentDir = path.join(codebaseRoot, 'resources/pi-agent');

    // Set up a fresh system prompt override for critique
    const loader = new DefaultResourceLoader({
      cwd: this.workspacePath,
      agentDir: localAgentDir,
      systemPromptOverride: () => this.telemetry
        ? this.telemetry.getPromptText('critique-system')
        : loadPrompt(this.workspacePath, 'critique.system.md'),
      noContextFiles: !this.useWorkspaceResources,
      noSkills: !this.useWorkspaceResources,
      noPromptTemplates: !this.useWorkspaceResources,
      noThemes: !this.useWorkspaceResources,
    });
    await loader.reload();

    // Create a fresh session with no tools for safety
    const { session } = await createAgentSession({
      cwd: this.workspacePath,
      modelRuntime,
      tools: [], // No tools allowed for the critique agent (stateless and secure)
      sessionManager: SessionManager.inMemory(), // Fresh session, no persistence
      resourceLoader: loader,
    });

    if (bindTelemetry) {
      bindTelemetry(session);
    }

    let critiqueFeedback = '';

    if (this.logger) {
      this.logger.bindSession(session, 'Critique', this.isStreaming);
    }

    // Subscribe locally to collect feedback for approval check
    session.subscribe((event: any) => {
      if (event.type === 'message_update') {
        if (event.assistantMessageEvent?.type === 'text_delta') {
          critiqueFeedback += event.assistantMessageEvent.delta || '';
        }
      }
    });

    // Send the plan content for critique
    const userPrompt = this.telemetry
      ? this.telemetry.compilePrompt('critique-user', { planContent })
      : renderPrompt(loadPrompt(this.workspacePath, 'critique.user.md'), { planContent });
    await session.prompt(userPrompt);

    const isApproved = critiqueFeedback.trim().toUpperCase().startsWith('APPROVED');

    return {
      approved: isApproved,
      feedback: critiqueFeedback,
    };
  }
}
