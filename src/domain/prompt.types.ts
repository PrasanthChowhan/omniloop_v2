export interface DomainPrompt {
  name: string;
  version: number;
  text: string;
  compile(vars: Record<string, string | undefined>): string;
  rawPromptObject?: any;
}
