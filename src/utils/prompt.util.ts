import * as fs from 'fs';
import * as path from 'path';

/**
 * Loads a prompt from the workspace prompts/ directory.
 * Throws an error if the file is missing.
 */
export function loadPrompt(workspacePath: string, fileName: string): string {
  const filePath = path.join(workspacePath, 'prompts', fileName);
  if (!fs.existsSync(filePath)) {
    throw new Error(`Required prompt file is missing: ${path.relative(workspacePath, filePath)}`);
  }
  return fs.readFileSync(filePath, 'utf8');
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
