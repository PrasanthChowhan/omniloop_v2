// Imports from @earendil-works/pi-coding-agent are loaded dynamically inside executePlan
import { Type } from '@sinclair/typebox'; // Typebox is a dependency of typebox/pi-coding-agent
import * as fs from 'fs';
import * as path from 'path';
import * as readline from 'readline';
import { DockerService } from '../../infrastructure/docker.service';
import { TaskStep } from '../../domain/session.types';
import { loadPrompt, renderPrompt } from '../../utils/prompt.util';
import { getAgentModule, getModelRuntime } from '../../infrastructure/agent.module';
import { LangfuseIntegration } from '../../infrastructure/langfuse.integration';

export class DeveloperService {
  private workspacePath: string;
  private dockerService: DockerService;
  private sessionPath: string;
  private useWorkspaceResources: boolean;
  private sessionCache: any = null;
  private telemetry: LangfuseIntegration | null;

  constructor(
    workspacePath: string = process.cwd(),
    image?: string,
    useWorkspaceResources: boolean = false,
    sessionPath?: string,
    telemetry: LangfuseIntegration | null = null
  ) {
    this.workspacePath = workspacePath;
    this.dockerService = new DockerService({ workspacePath, image });
    this.sessionPath = sessionPath || path.join(this.workspacePath, '.omniloop', 'session.json');
    this.useWorkspaceResources = useWorkspaceResources;
    this.telemetry = telemetry;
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
   * Loads the session state.
   */
  private loadSession(): any {
    if (this.sessionCache) {
      return JSON.parse(JSON.stringify(this.sessionCache));
    }
    if (fs.existsSync(this.sessionPath)) {
      try {
        const sessionState = JSON.parse(fs.readFileSync(this.sessionPath, 'utf8'));
        this.sessionCache = sessionState;
        return JSON.parse(JSON.stringify(this.sessionCache));
      } catch (e) {
        throw new Error(`Failed to parse session file: ${this.sessionPath}`);
      }
    }
    throw new Error(`Session file not found: ${this.sessionPath}`);
  }

  /**
   * Saves the session state.
   */
  private saveSession(sessionState: any): void {
    sessionState.updatedAt = new Date().toISOString();
    this.sessionCache = JSON.parse(JSON.stringify(sessionState));
    fs.writeFileSync(this.sessionPath, JSON.stringify(sessionState, null, 2), 'utf8');
  }

  /**
   * Updates task status in the session state.
   */
  private updateTaskStatus(
    taskId: string,
    status: 'pending' | 'in_progress' | 'completed' | 'failed',
    result?: string,
    error?: string
  ): void {
    const sessionState = this.loadSession();
    const task = sessionState.steps.find((t: any) => t.id === taskId);
    if (task) {
      task.status = status;
      if (result !== undefined) task.result = result;
      if (error !== undefined) task.error = error;
      this.saveSession(sessionState);
    }
  }

  /**
   * Starts the developer execution flow.
   */
  public async executePlan(
    taskDescription: string,
    bindTelemetry?: (session: any, taskName: string) => void,
    isStreaming: boolean = false,
    noEdit: boolean = false
  ): Promise<void> {
    console.log('Spinning up Docker container sandbox...');
    await this.dockerService.start();
    console.log(`Docker sandbox running in container: ${this.dockerService.getContainerName()}`);

    try {
      const {
        createAgentSession,
        SessionManager,
        DefaultResourceLoader,
        defineTool,
      } = await getAgentModule();
      const modelRuntime = await getModelRuntime();

      const codebaseRoot = path.resolve(__dirname, '../../..');
      const localAgentDir = path.join(codebaseRoot, 'resources/pi-agent');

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

      // Custom tool to update task status
      const updateTaskStatusTool = defineTool({
        name: 'update_task_status',
        label: 'Update Task Status',
        description:
          'Update the status of the current task. Call this with "completed" when you have verified the task is done, or "failed" if you cannot complete it.',
        parameters: Type.Object({
          taskId: Type.String({ description: 'The ID of the task being updated.' }),
          status: Type.Union([Type.Literal('completed'), Type.Literal('failed')], {
            description: 'The final status of the task.',
          }),
          result: Type.Optional(Type.String({ description: 'Details of what was achieved.' })),
          error: Type.Optional(Type.String({ description: 'Error details if the task failed.' })),
        }),
        execute: async (_toolCallId: string, params: any) => {
          const taskId = (params as any).taskId;
          const status = (params as any).status;
          const result = (params as any).result || '';
          const error = (params as any).error || '';
          this.updateTaskStatus(taskId, status, result, error);
          return {
            content: [{ type: 'text', text: `Task ${taskId} status updated to ${status}.` }],
            details: {},
          };
        },
      });

      console.log('Orchestrating task execution loop...');

      const planContent = fs.existsSync(path.join(this.workspacePath, 'plan.md'))
        ? fs.readFileSync(path.join(this.workspacePath, 'plan.md'), 'utf8')
        : '';

      const loader = new DefaultResourceLoader({
        cwd: this.workspacePath,
        agentDir: localAgentDir,
        systemPromptOverride: () => this.telemetry
          ? this.telemetry.getPromptText('developer-system')
          : loadPrompt(this.workspacePath, 'developer.system.md'),
        noContextFiles: !this.useWorkspaceResources,
        noSkills: !this.useWorkspaceResources,
        noPromptTemplates: !this.useWorkspaceResources,
        noThemes: !this.useWorkspaceResources,
      });
      await loader.reload();

      const toolsWhitelist = [
        'read',
        'write',
        'grep',
        'find',
        'sandbox_run_command',
        'update_task_status',
      ];
      if (!noEdit) {
        toolsWhitelist.push('edit');
      }

      // eslint-disable-next-line no-constant-condition
      while (true) {
        const sessionState = this.loadSession();
        const nextTask = sessionState.steps.find(
          (t: TaskStep) => t.status === 'pending' || t.status === 'in_progress'
        );

        if (!nextTask) {
          console.log('\nAll tasks completed successfully.');
          sessionState.status = 'completed';
          this.saveSession(sessionState);
          break;
        }

        console.log(`\nExecuting Task ${nextTask.id}: "${nextTask.description}"`);
        this.updateTaskStatus(nextTask.id, 'in_progress');

        let attempts = 0;
        const maxRetries = 3;
        let success = false;

        while (attempts < maxRetries) {
          attempts++;
          console.log(`Attempt ${attempts}/${maxRetries} for Task ${nextTask.id}...`);

          const { session } = await createAgentSession({
            cwd: this.workspacePath,
            modelRuntime,
            tools: toolsWhitelist,
            customTools: [sandboxRunCommandTool, updateTaskStatusTool],
            sessionManager: SessionManager.inMemory(),
            resourceLoader: loader,
          });

          if (bindTelemetry) {
            bindTelemetry(session, `Developer Task ${nextTask.id} (Attempt ${attempts})`);
          }

          if (isStreaming) {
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

          const userPrompt = this.telemetry
            ? this.telemetry.compilePrompt('developer-user', {
                planContent,
                taskId: nextTask.id,
                taskDescription: nextTask.description,
              })
            : renderPrompt(loadPrompt(this.workspacePath, 'developer.user.md'), {
                planContent,
                taskId: nextTask.id,
                taskDescription: nextTask.description,
              });

          try {
            await session.prompt(userPrompt);

            // Check if status was updated to completed or failed
            const currentSession = this.loadSession();
            const updatedTask = currentSession.steps.find((t: TaskStep) => t.id === nextTask.id);
            if (updatedTask && updatedTask.status === 'completed') {
              success = true;
              break;
            } else if (updatedTask && updatedTask.status === 'failed') {
              // Explicitly marked as failed by agent
              break;
            }
          } catch (error: any) {
            console.error(`Attempt ${attempts} failed with error: ${error.message}`);
          }
        }

        if (!success) {
          console.error(
            `\nTask ${nextTask.id} failed after ${maxRetries} attempts. Halting execution loop.`
          );
          this.updateTaskStatus(
            nextTask.id,
            'failed',
            undefined,
            'Max retry limit reached without success.'
          );
          const currentSession = this.loadSession();
          currentSession.status = 'failed';
          this.saveSession(currentSession);
          throw new Error(`Task ${nextTask.id} failed. Execution halted.`);
        }
      }
    } catch (error: any) {
      console.error(`\nExecution failed: ${error.message}`);
      throw error;
    } finally {
      console.log('Stopping Docker container sandbox...');
      await this.dockerService.stop();
    }
  }
}
