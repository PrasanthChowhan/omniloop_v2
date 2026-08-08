import { Langfuse } from 'langfuse';

export class LangfuseIntegration {
  private langfuse: Langfuse;
  private traces: Map<string, any> = new Map();
  private turnSpans: Map<string, any> = new Map();
  private toolSpans: Map<string, Map<string, any>> = new Map();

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
  public bindSession(session: any, taskName: string, parentSessionId?: string): void {
    const sessionId = session.sessionId;

    session.subscribe((event: any) => {
      try {
        switch (event.type) {
          case 'agent_start': {
            const trace = this.langfuse.trace({
              id: sessionId,
              name: taskName,
              sessionId: parentSessionId,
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
              const turnSpan = trace.span({
                name: 'Agent Turn',
              });
              this.turnSpans.set(sessionId, turnSpan);
            }
            break;
          }

          case 'turn_end': {
            const turnSpan = this.turnSpans.get(sessionId);
            if (turnSpan) {
              const assistantMessage = event.message;
              turnSpan.generation({
                name: 'LLM Response',
                model: session.model?.id || 'unknown',
                output: assistantMessage?.content,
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

          case 'agent_end':
            // Clean up session-specific tracing maps, but do not shut down Langfuse
            this.traces.delete(sessionId);
            this.turnSpans.delete(sessionId);
            this.toolSpans.delete(sessionId);
            break;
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
