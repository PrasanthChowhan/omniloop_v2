import * as fs from 'fs';
import * as path from 'path';
import { loadPrompt, renderPrompt } from '../src/utils/prompt.util';

describe('Prompt Utilities', () => {
  const testWorkspace = path.join(__dirname, 'test_workspace_prompts');

  beforeEach(() => {
    // Clean up test workspace if it exists
    if (fs.existsSync(testWorkspace)) {
      fs.rmSync(testWorkspace, { recursive: true, force: true });
    }
    fs.mkdirSync(testWorkspace, { recursive: true });
  });

  afterEach(() => {
    if (fs.existsSync(testWorkspace)) {
      fs.rmSync(testWorkspace, { recursive: true, force: true });
    }
  });

  it('should throw an error if prompts directory does not exist', () => {
    expect(() => {
      loadPrompt(testWorkspace, 'planner.system.md');
    }).toThrow('Required prompt file is missing: prompts\\planner.system.md');
  });

  it('should throw an error if prompts directory exists but file does not', () => {
    const promptsDir = path.join(testWorkspace, 'prompts');
    fs.mkdirSync(promptsDir);

    expect(() => {
      loadPrompt(testWorkspace, 'planner.system.md');
    }).toThrow('Required prompt file is missing: prompts\\planner.system.md');
  });

  it('should load prompt if file exists in prompts directory', () => {
    const promptsDir = path.join(testWorkspace, 'prompts');
    fs.mkdirSync(promptsDir);

    const customPrompt = 'Custom Planner System Prompt';
    const filePath = path.join(promptsDir, 'planner.system.md');
    fs.writeFileSync(filePath, customPrompt, 'utf8');

    const loadedPrompt = loadPrompt(testWorkspace, 'planner.system.md');
    expect(loadedPrompt).toBe(customPrompt);
  });

  it('should render template variables correctly', () => {
    const template = 'Task: {{task}}, Plan:\n{{planContent}}';
    const result = renderPrompt(template, {
      task: 'Build a calculator',
      planContent: 'Step 1: Write UI',
    });

    expect(result).toBe('Task: Build a calculator, Plan:\nStep 1: Write UI');
  });
});
