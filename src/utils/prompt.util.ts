import * as fs from 'fs';
import * as path from 'path';

const promptCache = new Map<string, string>();

/**
 * Loads a prompt from the workspace prompts/ directory.
 * Throws an error if the file is missing.
 */
export function loadPrompt(workspacePath: string, fileName: string): string {
  // Check workspace first
  const workspacePromptPath = path.join(workspacePath, 'prompts', fileName);
  if (promptCache.has(workspacePromptPath)) {
    return promptCache.get(workspacePromptPath)!;
  }
  if (fs.existsSync(workspacePromptPath)) {
    const content = fs.readFileSync(workspacePromptPath, 'utf8');
    promptCache.set(workspacePromptPath, content);
    return content;
  }

  // Fallback to built-in prompt in the package root
  const packageRoot = path.resolve(__dirname, '../..');
  const packagePromptPath = path.join(packageRoot, 'prompts', fileName);
  if (promptCache.has(packagePromptPath)) {
    return promptCache.get(packagePromptPath)!;
  }
  if (fs.existsSync(packagePromptPath)) {
    const content = fs.readFileSync(packagePromptPath, 'utf8');
    promptCache.set(packagePromptPath, content);
    return content;
  }

  throw new Error(`Required prompt file is missing: prompts${path.sep}${fileName}`);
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
