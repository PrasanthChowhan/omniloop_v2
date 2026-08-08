// Imports from @earendil-works/pi-coding-agent are loaded dynamically inside evaluatePlan
import { CritiqueResult } from '../../domain/session.types';

export class CritiqueService {
  private workspacePath: string;

  constructor(workspacePath: string = process.cwd()) {
    this.workspacePath = workspacePath;
  }

  /**
   * Instantiates a FRESH Critique session and evaluates the plan.
   */
  public async evaluatePlan(planContent: string, bindTelemetry?: (session: any) => void): Promise<CritiqueResult> {
    const { ModelRuntime, DefaultResourceLoader, getAgentDir, createAgentSession, SessionManager } =
      await eval("import('@earendil-works/pi-coding-agent')");
    const modelRuntime = await ModelRuntime.create();

    // Set up a fresh system prompt override for critique
    const loader = new DefaultResourceLoader({
      cwd: this.workspacePath,
      agentDir: getAgentDir(),
      systemPromptOverride: () =>
        `You are the Omniloop Critique Agent. Your task is to evaluate the draft plan.md.
         Evaluate it against:
         - Security: Are there sensitive keys, open access, or risky commands?
         - Code duplication: Are we reusing existing code/helpers?
         - Performance: Are the proposed algorithms/approaches efficient?
         - Best practices: Does it match the target programming language industry standards?
         
         If the plan is completely ready, safe, and robust, start your response with 'APPROVED'.
         If any revisions are needed, list clear, structured, and actionable feedback. Do NOT approve if there are issues.`,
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

    // Subscribe to stream the critique response
    session.subscribe((event: any) => {
      if (event.type === 'message_update' && event.assistantMessageEvent.type === 'text_delta') {
        critiqueFeedback += event.assistantMessageEvent.delta;
      }
    });

    // Send the plan content for critique
    await session.prompt(
      `Please evaluate the following implementation plan. Remember to start with 'APPROVED' if it is ready, or list your feedback:\n\n${planContent}`
    );

    const isApproved = critiqueFeedback.trim().toUpperCase().startsWith('APPROVED');

    return {
      approved: isApproved,
      feedback: critiqueFeedback,
    };
  }
}
