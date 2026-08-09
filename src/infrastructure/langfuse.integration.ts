import { LangfuseClient } from '@langfuse/client';
import { NodeSDK } from '@opentelemetry/sdk-node';
import { LangfuseSpanProcessor } from '@langfuse/otel';
import { startObservation, propagateAttributes } from '@langfuse/tracing';
import * as crypto from 'crypto';
import { DomainPrompt } from '../domain/prompt.types';
import { loadPrompt, renderPrompt } from '../utils/prompt.util';

export class LangfuseIntegration {
  private langfuseClient: LangfuseClient;
  private otelSdk: NodeSDK;
  private traces: Map<string, any> = new Map();
  private turnSpans: Map<string, any> = new Map();
  private toolSpans: Map<string, Map<string, any>> = new Map();
  private prompts: Map<string, string> = new Map();
  private systemPrompts: Map<string, string> = new Map();
  private fetchedPrompts: Map<string, DomainPrompt> = new Map();


  private spanProcessor!: LangfuseSpanProcessor;

  constructor() {
    this.spanProcessor = new LangfuseSpanProcessor();
    this.otelSdk = new NodeSDK({
      spanProcessors: [this.spanProcessor],
    });
    this.otelSdk.start();

    // Read from environment variables if present
    this.langfuseClient = new LangfuseClient({
      publicKey: process.env.LANGFUSE_PUBLIC_KEY,
      secretKey: process.env.LANGFUSE_SECRET_KEY,
      baseUrl: process.env.LANGFUSE_BASE_URL || 'https://cloud.langfuse.com',
    });
  }

  /**
   * Pre-fetches prompts from Langfuse with local fallbacks.
   */
  public async preFetchPrompts(workspacePath: string): Promise<void> {
    const promptKeys = [
      { key: 'planner-system', fileName: 'planner.system.md' },
      { key: 'planner-user', fileName: 'planner.user.md' },
      { key: 'critique-system', fileName: 'critique.system.md' },
      { key: 'critique-user', fileName: 'critique.user.md' },
      { key: 'developer-system', fileName: 'developer.system.md' },
      { key: 'developer-user', fileName: 'developer.user.md' },
      { key: 'extractor-system', fileName: 'extractor.system.md' },
      { key: 'extractor-user', fileName: 'extractor.user.md' },
    ];

    for (const item of promptKeys) {
      let localTemplate = '';
      try {
        localTemplate = loadPrompt(workspacePath, item.fileName);
      } catch (err) {
        console.warn(`Local fallback prompt not found for ${item.fileName}:`, err);
      }

      const cacheTtlSeconds = process.env.NODE_ENV === 'test' || process.env.LANGFUSE_CACHE_TTL === '0' ? 0 : 60;

      try {
        const prompt = await this.langfuseClient.prompt.get(item.key, {
          label: 'production',
          cacheTtlSeconds,
          fallback: localTemplate || undefined,
        });

        this.fetchedPrompts.set(item.key, {
          name: item.key,
          version: prompt.version ?? 0,
          text: prompt.prompt || localTemplate,
          compile: (vars: Record<string, string | undefined>) => {
            const cleanVars: Record<string, string> = {};
            for (const [k, v] of Object.entries(vars)) {
              if (v !== undefined) {
                cleanVars[k] = v;
              }
            }
            return prompt.compile(cleanVars);
          },
          rawPromptObject: prompt,
        });
      } catch (err) {
        console.warn(`Failed to fetch prompt '${item.key}' from Langfuse. Using local fallback. Error:`, err);
        this.fetchedPrompts.set(item.key, {
          name: item.key,
          version: 0,
          text: localTemplate,
          compile: (vars: Record<string, string | undefined>) => renderPrompt(localTemplate, vars),
        });
      }
    }
  }

  /**
   * Synchronously retrieves the pre-fetched prompt text.
   */
  public getPromptText(name: string): string {
    const prompt = this.fetchedPrompts.get(name);
    return prompt ? prompt.text : '';
  }

  /**
   * Synchronously compiles the pre-fetched prompt.
   */
  public compilePrompt(name: string, vars: Record<string, string | undefined>): string {
    const prompt = this.fetchedPrompts.get(name);
    return prompt ? prompt.compile(vars) : '';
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
        propagateAttributes({
          sessionId: parentSessionId || sessionId,
        }, () => {
          switch (event.type) {
            case 'agent_start': {
              const prompt = getLatestUserMessage(session);
              if (prompt) {
                this.prompts.set(sessionId, prompt);
              }

              // Generate a valid 32-hexchar traceId from sessionId (MD5 is 32 hex chars)
              const traceId = sessionId.length === 32 
                ? sessionId 
                : crypto.createHash('md5').update(sessionId).digest('hex');

              const trace = startObservation(taskName, {
                input: prompt || undefined,
                metadata: {
                  sessionId,
                  model: session.model?.id,
                },
              }, {
                parentSpanContext: {
                  traceId,
                  spanId: traceId.substring(0, 16),
                  traceFlags: 1,
                }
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
                const turnSpan = trace.startObservation('turn', {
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

                const promptKey = getPromptKeyForTaskName(taskName);
                const domainPrompt = promptKey ? this.fetchedPrompts.get(promptKey) : undefined;
                const promptObject = domainPrompt?.rawPromptObject;

                const usage = assistantMessage?.usage;
                let usageDetails: any = undefined;
                let costDetails: any = undefined;

                if (usage) {
                  usageDetails = {
                    input: usage.input ?? 0,
                    output: usage.output ?? 0,
                    total: (usage.input ?? 0) + (usage.output ?? 0) + (usage.cacheRead ?? 0) + (usage.cacheWrite ?? 0),
                  };
                  if (usage.cacheRead) {
                    usageDetails.input_cached_tokens = usage.cacheRead;
                  }
                  if (usage.cacheWrite) {
                    usageDetails.input_cache_creation = usage.cacheWrite;
                  }

                  if (usage.cost) {
                    costDetails = {
                      total: usage.cost.total ?? 0,
                    };
                    if (usage.cost.input !== undefined) costDetails.input = usage.cost.input;
                    if (usage.cost.output !== undefined) costDetails.output = usage.cost.output;
                    if (usage.cost.cacheRead !== undefined) costDetails.input_cached_tokens = usage.cost.cacheRead;
                    if (usage.cost.cacheWrite !== undefined) costDetails.input_cache_creation = usage.cost.cacheWrite;
                  }
                }

                const generation = turnSpan.startObservation('llm', {
                  model: session.model?.id || 'unknown',
                  input: history,
                  output: output,
                  prompt: promptObject,
                  usageDetails,
                  costDetails,
                }, { asType: 'generation' });

                generation.end();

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
                const toolSpan = parent.startObservation(`Tool: ${event.toolName}`, {
                  input: event.arguments,
                }, { asType: 'span' });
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
                  toolSpan.update({
                    output: event.output,
                    metadata: {
                      isError: event.isError,
                      details: event.details,
                    },
                  });
                  toolSpan.end();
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
                trace.end();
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
        });
      } catch (err) {
        console.error('Langfuse tracing error:', err);
      }
    });
  }

  public async flush(): Promise<void> {
    await this.spanProcessor.forceFlush();
  }

  public async shutdown(): Promise<void> {
    await this.otelSdk.shutdown();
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

function getPromptKeyForTaskName(taskName: string): string | undefined {
  const normalized = taskName.toLowerCase();
  if (normalized === 'planner') {
    return 'planner-system';
  }
  if (normalized.startsWith('critique')) {
    return 'critique-system';
  }
  if (normalized.startsWith('developer')) {
    return 'developer-system';
  }
  if (normalized === 'extractor') {
    return 'extractor-system';
  }
  return undefined;
}
