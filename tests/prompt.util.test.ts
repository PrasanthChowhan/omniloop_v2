import * as fs from 'fs';
import * as path from 'path';
import { loadPrompt, renderPrompt } from '../src/utils/prompt.util';

import * as os from 'os';

describe('Prompt Utilities', () => {
  let testWorkspace: string;

  beforeEach(() => {
    testWorkspace = fs.mkdtempSync(path.join(os.tmpdir(), 'test-workspace-prompts-'));
  });

  afterEach(() => {
    try {
      if (fs.existsSync(testWorkspace)) {
        fs.rmSync(testWorkspace, { recursive: true, force: true });
      }
    } catch (e) {
      // Ignore cleanup error on Windows if locked
    }
  });

  it('should throw an error if prompts directory does not exist', () => {
    expect(() => {
      loadPrompt(testWorkspace, 'planner.system.md');
    }).toThrow(`Required prompt file is missing: prompts${path.sep}planner.system.md`);
  });

  it('should throw an error if prompts directory exists but file does not', () => {
    const promptsDir = path.join(testWorkspace, 'prompts');
    fs.mkdirSync(promptsDir);

    expect(() => {
      loadPrompt(testWorkspace, 'planner.system.md');
    }).toThrow(`Required prompt file is missing: prompts${path.sep}planner.system.md`);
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
