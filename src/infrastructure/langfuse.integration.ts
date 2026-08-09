import { Langfuse } from 'langfuse';

export class LangfuseIntegration {
  private langfuse: Langfuse;
  private traces: Map<string, any> = new Map();
  private turnSpans: Map<string, any> = new Map();
  private toolSpans: Map<string, Map<string, any>> = new Map();
  private prompts: Map<string, string> = new Map();
  private systemPrompts: Map<string, string> = new Map();

  constructor() {
    // Read from environment variables if present
    this.langfuse = new Langfuse({
      publicKey: process.env.LANGFUSE_PUBLIC_KEY,
      secretKey: process.env.LANGFUSE_SECRET_KEY,
      baseUrl: process.env.LANGFUSE_BASE_URL || 'https://cloud.langfuse.com',
    });
  }

  /**
   * Bind the Langfuse telemetry to a Pi Agent Session.
   */
  public bindSession(session: any, taskName: string, parentSessionId?: string, systemPrompt?: string): void {
    const sessionId = session.sessionId;
    const resolvedSystemPrompt = systemPrompt || extractSystemPrompt(session);
    if (resolvedSystemPrompt) {
      this.systemPrompts.set(sessionId, resolvedSystemPrompt);
    }

    session.subscribe((event: any) => {
      try {
        switch (event.type) {
          case 'agent_start': {
            const prompt = getLatestUserMessage(session);
            if (prompt) {
              this.prompts.set(sessionId, prompt);
            }

            const trace = this.langfuse.trace({
              id: sessionId,
              name: taskName,
              sessionId: parentSessionId,
              input: prompt || undefined,
              metadata: {
                sessionId,
                model: session.model?.id,
              },
            });
            this.traces.set(sessionId, trace);
            this.toolSpans.set(sessionId, new Map());
            break;
          }

          case 'turn_start': {
            const trace = this.traces.get(sessionId);
            if (trace) {
              const prompt = getLatestUserMessage(session);
              if (prompt) {
                this.prompts.set(sessionId, prompt);
              }
              const turnSpan = trace.span({
                name: 'Agent Turn',
                input: prompt || undefined,
              });
              this.turnSpans.set(sessionId, turnSpan);
            }
            break;
          }

          case 'message_end': {
            const message = event.message;
            if (message && message.role === 'user') {
              const prompt = getMessageContent(message);
              if (prompt) {
                const trace = this.traces.get(sessionId);
                if (trace && !this.prompts.has(sessionId)) {
                  trace.update({
                    input: prompt,
                  });
                }
                this.prompts.set(sessionId, prompt);

                const turnSpan = this.turnSpans.get(sessionId);
                if (turnSpan) {
                  turnSpan.update({
                    input: prompt,
                  });
                }
              }
            }
            break;
          }

          case 'turn_end': {
            const turnSpan = this.turnSpans.get(sessionId);
            if (turnSpan) {
              const assistantMessage = event.message;
              const output = getMessageContent(assistantMessage);
              const systemPrompt = this.systemPrompts.get(sessionId);
              const history = getChatHistory(session, systemPrompt);

              turnSpan.generation({
                name: 'LLM Response',
                model: session.model?.id || 'unknown',
                input: history,
                output: output,
              });

              turnSpan.update({
                output: output,
              });

              turnSpan.end();
              this.turnSpans.delete(sessionId);
            }
            break;
          }

          case 'tool_execution_start': {
            const turnSpan = this.turnSpans.get(sessionId);
            const trace = this.traces.get(sessionId);
            const parent = turnSpan || trace;
            if (parent) {
              const toolSpan = parent.span({
                name: `Tool: ${event.toolName}`,
                input: event.arguments,
              });
              const sessionToolSpans = this.toolSpans.get(sessionId);
              if (sessionToolSpans) {
                sessionToolSpans.set(event.toolCallId || event.toolName, toolSpan);
              }
            }
            break;
          }

          case 'tool_execution_end': {
            const sessionToolSpans = this.toolSpans.get(sessionId);
            if (sessionToolSpans) {
              const toolCallId = event.toolCallId || event.toolName;
              const toolSpan = sessionToolSpans.get(toolCallId);
              if (toolSpan) {
                toolSpan.end({
                  output: event.output,
                  metadata: {
                    isError: event.isError,
                    details: event.details,
                  },
                });
                sessionToolSpans.delete(toolCallId);
              }
            }
            break;
          }

          case 'agent_end': {
            const trace = this.traces.get(sessionId);
            if (trace) {
              const messages = event.messages || [];
              const lastAssistant = messages.slice().reverse().find((m: any) => m.role === 'assistant');
              if (lastAssistant) {
                const output = getMessageContent(lastAssistant);
                if (output) {
                  trace.update({
                    output: output,
                  });
                }
              }
            }
            // Clean up session-specific tracing maps, but do not shut down Langfuse
            this.traces.delete(sessionId);
            this.turnSpans.delete(sessionId);
            this.toolSpans.delete(sessionId);
            this.prompts.delete(sessionId);
            this.systemPrompts.delete(sessionId);
            break;
          }
        }
      } catch (err) {
        console.error('Langfuse tracing error:', err);
      }
    });
  }

  public async flush(): Promise<void> {
    await this.langfuse.flushAsync();
  }

  public async shutdown(): Promise<void> {
    await this.langfuse.shutdownAsync();
  }
}

function getLatestUserMessage(session: any): string {
  try {
    const messages = session.messages || [];
    const userMessages = messages.filter((m: any) => m.role === 'user');
    if (userMessages.length === 0) return '';
    const lastUser = userMessages[userMessages.length - 1];
    return getMessageContent(lastUser);
  } catch (err) {
    // Ignore extraction errors
  }
  return '';
}

function getMessageContent(message: any): string {
  try {
    if (!message) return '';
    if (typeof message.content === 'string') {
      return message.content;
    }
    if (Array.isArray(message.content)) {
      const parts: string[] = [];
      for (const part of message.content) {
        if (part.type === 'text') {
          parts.push(part.text || '');
        } else if (part.type === 'thinking') {
          parts.push(`[Thinking]\n${part.thinking || ''}`);
        } else if (part.type === 'toolCall') {
          parts.push(`[Tool Call: ${part.name}]\nArguments: ${JSON.stringify(part.arguments)}`);
        }
      }
      return parts.join('\n\n');
    }
  } catch (err) {
    // Ignore extraction errors
  }
  return '';
}

function extractSystemPrompt(session: any): string | undefined {
  if (session && session._resourceLoader) {
    if (typeof session._resourceLoader.systemPrompt === 'string') {
      return session._resourceLoader.systemPrompt;
    }
    if (typeof session._resourceLoader.getSystemPrompt === 'function') {
      try {
        const prompt = session._resourceLoader.getSystemPrompt();
        if (typeof prompt === 'string') {
          return prompt;
        }
      } catch {
        // Ignore error
      }
    }
  }
  return undefined;
}

function getChatHistory(session: any, systemPrompt?: string): any[] {
  try {
    const messages = session.messages || [];
    const chatMessages = messages.map((m: any) => {
      let role = m.role;
      if (role === 'toolResult') {
        role = 'tool';
      }

      return {
        role,
        content: getMessageContent(m),
      };
    });

    if (systemPrompt) {
      chatMessages.unshift({
        role: 'system',
        content: systemPrompt,
      });
    }

    return chatMessages;
  } catch {
    return [];
  }
}
