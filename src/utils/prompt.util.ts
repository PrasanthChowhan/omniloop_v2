import * as fs from 'fs';
import * as path from 'path';

const promptCache = new Map<string, string>();

/**
 * Loads a prompt from the workspace prompts/ directory.
 * Throws an error if the file is missing.
 */
export function loadPrompt(workspacePath: string, fileName: string): string {
  const filePath = path.join(workspacePath, 'prompts', fileName);

  if (promptCache.has(filePath)) {
    return promptCache.get(filePath)!;
  }

  if (!fs.existsSync(filePath)) {
    throw new Error(`Required prompt file is missing: ${path.relative(workspacePath, filePath)}`);
  }

  const content = fs.readFileSync(filePath, 'utf8');
  promptCache.set(filePath, content);
  return content;
}

/**
 * Renders a prompt template by injecting context variables.
 */
export function renderPrompt(template: string, vars: Record<string, string | undefined>): string {
  let rendered = template;
  for (const [key, value] of Object.entries(vars)) {
    if (value !== undefined) {
      rendered = rendered.replace(new RegExp(`\\{\\{${key}\\}\\}`, 'g'), value);
    }
  }
  return rendered;
}
