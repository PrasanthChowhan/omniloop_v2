import * as path from 'path';
import { TaskStep } from '../../domain/session.types';
import { loadPrompt, renderPrompt } from '../../utils/prompt.util';
import { getAgentModule, getModelRuntime } from '../../infrastructure/agent.module';

export class ExtractorService {
  private workspacePath: string;
  private useWorkspaceResources: boolean;

  constructor(workspacePath: string = process.cwd(), useWorkspaceResources: boolean = false) {
    this.workspacePath = workspacePath;
    this.useWorkspaceResources = useWorkspaceResources;
  }

  /**
   * Instantiates a stateless extractor session and turns the markdown plan into a JSON task list.
   */
  public async extractTasks(
    planContent: string,
    bindTelemetry?: (session: any) => void
  ): Promise<TaskStep[]> {
    const { DefaultResourceLoader, createAgentSession, SessionManager } =
      await getAgentModule();
    const modelRuntime = await getModelRuntime();

    const codebaseRoot = path.resolve(__dirname, '../../..');
    const localAgentDir = path.join(codebaseRoot, 'resources/pi-agent');

    const loader = new DefaultResourceLoader({
      cwd: this.workspacePath,
      agentDir: localAgentDir,
      systemPromptOverride: () => loadPrompt(this.workspacePath, 'extractor.system.md'),
      noContextFiles: !this.useWorkspaceResources,
      noSkills: !this.useWorkspaceResources,
      noPromptTemplates: !this.useWorkspaceResources,
      noThemes: !this.useWorkspaceResources,
    });
    await loader.reload();

    const { session } = await createAgentSession({
      cwd: this.workspacePath,
      modelRuntime,
      tools: [], // Stateless extractor, no tools needed
      sessionManager: SessionManager.inMemory(),
      resourceLoader: loader,
    });

    if (bindTelemetry) {
      bindTelemetry(session);
    }

    let jsonOutput = '';

    session.subscribe((event: any) => {
      if (event.type === 'message_update' && event.assistantMessageEvent.type === 'text_delta') {
        jsonOutput += event.assistantMessageEvent.delta;
      }
    });

    const extractorUserPrompt = loadPrompt(this.workspacePath, 'extractor.user.md');
    const userPrompt = renderPrompt(extractorUserPrompt, { planContent });
    await session.prompt(userPrompt);

    // Clean up markdown block wrapping if present
    let cleanedJson = jsonOutput.trim();
    if (cleanedJson.startsWith('```')) {
      cleanedJson = cleanedJson.replace(/^```[a-zA-Z]*\n/, '').replace(/\n```$/, '');
    }
    cleanedJson = cleanedJson.trim();

    try {
      const parsed = JSON.parse(cleanedJson);
      if (Array.isArray(parsed)) {
        return parsed as TaskStep[];
      }
      throw new Error('Parsed output is not an array.');
    } catch (e: any) {
      console.error('Failed to parse extractor JSON output:', jsonOutput);
      throw new Error(`Failed to extract structured tasks: ${e.message}`);
    }
  }
}
