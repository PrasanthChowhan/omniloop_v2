import * as fs from 'fs';
import * as path from 'path';

export class AgentLogger {
  private logPath: string;
  private enableFileLogging: boolean;

  constructor(workspacePath: string, enableFileLogging: boolean = false) {
    const logDir = path.join(workspacePath, '.omniloop');
    if (enableFileLogging && !fs.existsSync(logDir)) {
      fs.mkdirSync(logDir, { recursive: true });
    }
    this.logPath = path.join(logDir, 'agent.log');
    this.enableFileLogging = enableFileLogging;
  }

  /**
   * Clears the log file for a fresh execution run.
   */
  public clear(): void {
    if (!this.enableFileLogging) return;
    try {
      fs.writeFileSync(this.logPath, '', 'utf8');
    } catch (err: any) {
      console.warn(`Failed to clear log file: ${err.message}`);
    }
  }

  /**
   * Logs a message with a specific level and ISO timestamp.
   */
  public log(level: string, message: string): void {
    if (!this.enableFileLogging) return;
    const timestamp = new Date().toISOString();
    try {
      fs.appendFileSync(this.logPath, `[${timestamp}] [${level}] ${message}\n`, 'utf8');
    } catch (err: any) {
      console.warn(`Failed to write to log file: ${err.message}`);
    }
  }

  /**
   * Binds the logger to an agent session.
   * Listens to model streaming delta events, tool executions, and turn completions.
   */
  public bindSession(session: any, agentName: string, isStreaming: boolean): void {
    let lastType: 'text' | 'thinking' | null = null;
    let currentThinkingText = '';
    let currentResponseText = '';

    session.subscribe((event: any) => {
      try {
        switch (event.type) {
          case 'agent_start':
            this.log('INFO', `[${agentName}] Agent session started.`);
            break;

          case 'turn_start':
            this.log('INFO', `[${agentName}] Turn started.`);
            break;

          case 'message_update': {
            const assistantEvent = event.assistantMessageEvent;
            if (assistantEvent?.type === 'text_delta') {
              const delta = assistantEvent.delta || '';
              currentResponseText += delta;

              if (isStreaming) {
                if (lastType === 'thinking') {
                  process.stdout.write('\x1b[0m\n'); // Reset ANSI styles, add newline
                }
                process.stdout.write(delta);
              }
              lastType = 'text';
            } else if (assistantEvent?.type === 'thinking_delta') {
              const delta = assistantEvent.delta || '';
              currentThinkingText += delta;

              if (isStreaming) {
                if (lastType !== 'thinking') {
                  process.stdout.write('\n\x1b[2m[Thinking...]\n'); // Start dim styling
                }
                process.stdout.write(delta);
              }
              lastType = 'thinking';
            }
            break;
          }

          case 'tool_execution_start': {
            if (isStreaming && lastType === 'thinking') {
              process.stdout.write('\x1b[0m\n');
              lastType = null;
            }
            const argsString = event.arguments ? JSON.stringify(event.arguments) : '';
            this.log('TOOL_CALL', `[${agentName}] Tool: ${event.toolName} | Args: ${argsString}`);
            if (isStreaming) {
              console.log(`\n[Agent executing tool: ${event.toolName}]`);
            }
            break;
          }

          case 'tool_execution_end': {
            const status = event.isError ? 'ERROR' : 'SUCCESS';
            const outputSnippet = typeof event.output === 'string'
              ? event.output.substring(0, 500)
              : JSON.stringify(event.output).substring(0, 500);
            this.log(
              'TOOL_RESPONSE',
              `[${agentName}] Tool: ${event.toolName} | Status: ${status} | Output snippet: ${outputSnippet}...`
            );
            break;
          }

          case 'turn_end':
            if (isStreaming && lastType === 'thinking') {
              process.stdout.write('\x1b[0m\n');
            }
            if (currentThinkingText) {
              this.log('THINKING', `[${agentName}] Thought:\n${currentThinkingText.trim()}`);
              currentThinkingText = '';
            }
            if (currentResponseText) {
              this.log('RESPONSE', `[${agentName}] Response:\n${currentResponseText.trim()}`);
              currentResponseText = '';
            }
            this.log('INFO', `[${agentName}] Turn ended.`);
            lastType = null;
            break;

          case 'agent_end':
            this.log('INFO', `[${agentName}] Agent session ended.`);
            break;
        }
      } catch (err: any) {
        this.log('ERROR', `[${agentName}] Error handling session event: ${err.message}`);
      }
    });
  }
}
