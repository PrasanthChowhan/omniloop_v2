// Imports from @earendil-works/pi-coding-agent are loaded dynamically inside executePlan
import { Type } from '@sinclair/typebox'; // Typebox is a dependency of typebox/pi-coding-agent
import * as fs from 'fs';
import * as path from 'path';
import * as readline from 'readline';
import { DockerService } from '../../infrastructure/docker.service';
import { SessionLog } from '../../domain/session.types';
import { loadPrompt, renderPrompt } from '../../utils/prompt.util';

export class DeveloperService {
  private workspacePath: string;
  private dockerService: DockerService;
  private sessionLog: SessionLog;
  private logPath: string;
  private useWorkspaceResources: boolean;

  constructor(
    workspacePath: string = process.cwd(),
    image?: string,
    useWorkspaceResources: boolean = false
  ) {
    this.workspacePath = workspacePath;
    this.dockerService = new DockerService({ workspacePath, image });
    this.logPath = path.join(this.workspacePath, 'session-log.json');
    this.sessionLog = this.loadOrCreateSessionLog();
    this.useWorkspaceResources = useWorkspaceResources;
  }

  /**
   * Prompts the user in the CLI.
   */
  private askUserInCli(question: string): Promise<string> {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });

    return new Promise((resolve) => {
      rl.question(`\n[Omniloop Prompt] ${question}\nAnswer: `, (answer) => {
        rl.close();
        resolve(answer);
      });
    });
  }

  /**
   * Loads the session log or creates a new one.
   */
  private loadOrCreateSessionLog(): SessionLog {
    if (fs.existsSync(this.logPath)) {
      try {
        return JSON.parse(fs.readFileSync(this.logPath, 'utf8'));
      } catch (e) {
        // Fall back to new log
      }
    }

    const newLog: SessionLog = {
      sessionId: `dev-${Date.now()}`,
      task: '',
      steps: [],
      planPath: path.join(this.workspacePath, 'plan.md'),
      status: 'planning',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    this.saveSessionLog(newLog);
    return newLog;
  }

  private saveSessionLog(log: SessionLog = this.sessionLog): void {
    this.sessionLog = log;
    this.sessionLog.updatedAt = new Date().toISOString();
    fs.writeFileSync(this.logPath, JSON.stringify(this.sessionLog, null, 2), 'utf8');
  }

  /**
   * Starts the developer execution flow.
   */
  public async executePlan(
    taskDescription: string,
    bindTelemetry?: (session: any) => void
  ): Promise<void> {
    this.sessionLog.task = taskDescription;
    this.sessionLog.status = 'executing';
    this.saveSessionLog();

    console.log('Spinning up Docker container sandbox...');
    await this.dockerService.start();
    console.log(`Docker sandbox running in container: ${this.dockerService.getContainerName()}`);

    try {
      const {
        createAgentSession,
        SessionManager,
        ModelRuntime,
        DefaultResourceLoader,
        defineTool,
        getAgentDir,
      } = await eval("import('@earendil-works/pi-coding-agent')");
      const modelRuntime = await ModelRuntime.create();

      const loader = new DefaultResourceLoader({
        cwd: this.workspacePath,
        agentDir: getAgentDir(),
        systemPromptOverride: () => loadPrompt(this.workspacePath, 'developer.system.md'),
        noContextFiles: !this.useWorkspaceResources,
        noSkills: !this.useWorkspaceResources,
        noPromptTemplates: !this.useWorkspaceResources,
        noThemes: !this.useWorkspaceResources,
      });
      await loader.reload();

      // Custom tool to run commands inside the sandbox container
      const sandboxRunCommandTool = defineTool({
        name: 'sandbox_run_command',
        label: 'Sandbox Run Command',
        description:
          'Execute a shell command inside the secure Docker container sandbox (e.g. run tests, build, compile).',
        parameters: Type.Object({
          command: Type.String({ description: 'The shell command to execute.' }),
        }),
        execute: async (_toolCallId: string, params: any) => {
          const cmd = (params as any).command || '';
          console.log(`\n[Sandbox EXEC] ${cmd}`);
          const result = this.dockerService.execute(cmd);
          return {
            content: [
              {
                type: 'text',
                text: `Exit Code: ${result.code}\nStdout:\n${result.stdout}\nStderr:\n${result.stderr}`,
              },
            ],
            details: result,
          };
        },
      });

      // Custom tool to ask user questions
      const askUserTool = defineTool({
        name: 'ask_user',
        label: 'Ask User',
        description:
          'Prompt the user for clarification when encountering ambiguity or requiring inputs.',
        parameters: Type.Object({
          question: Type.String({ description: 'The clarifying question to present to the user.' }),
        }),
        execute: async (_toolCallId: string, params: any) => {
          const question = (params as any).question || '';
          const answer = await this.askUserInCli(question);
          return {
            content: [{ type: 'text', text: `User feedback: "${answer}"` }],
            details: {},
          };
        },
      });

      const { session } = await createAgentSession({
        cwd: this.workspacePath,
        modelRuntime,
        tools: ['read', 'write', 'edit', 'grep', 'find'], // basic file operations on host workspace (mounted in container)
        customTools: [sandboxRunCommandTool, askUserTool],
        sessionManager: SessionManager.inMemory(),
        resourceLoader: loader,
      });

      if (bindTelemetry) {
        bindTelemetry(session);
      }

      // Read the approved plan
      const planContent = fs.existsSync(this.sessionLog.planPath)
        ? fs.readFileSync(this.sessionLog.planPath, 'utf8')
        : '';

      console.log('Orchestrating task execution...');
      const developerUserPrompt = loadPrompt(this.workspacePath, 'developer.user.md');
      const userPrompt = renderPrompt(developerUserPrompt, { task: taskDescription, planContent });
      await session.prompt(userPrompt);

      this.sessionLog.status = 'completed';
      this.saveSessionLog();
      console.log('Execution completed successfully.');
    } catch (error: any) {
      this.sessionLog.status = 'failed';
      this.saveSessionLog();
      console.error(`Execution failed: ${error.message}`);
      throw error;
    } finally {
      console.log('Stopping Docker container sandbox...');
      await this.dockerService.stop();
    }
  }

  public getSessionLog(): SessionLog {
    return this.sessionLog;
  }
}
