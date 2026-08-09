import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

describe('LangfuseIntegration - Prompt Versioning', () => {
  let testWorkspace: string;
  let telemetry: any;
  let mockGetPrompt: jest.Mock;

  beforeEach(() => {
    // Clear Jest module registry cache to isolate this test's mock requirements
    jest.resetModules();

    mockGetPrompt = jest.fn();

    jest.doMock('@langfuse/client', () => {
      return {
        LangfuseClient: jest.fn().mockImplementation(() => {
          return {
            prompt: {
              get: mockGetPrompt,
            },
          };
        }),
      };
    });

    jest.doMock('@opentelemetry/sdk-node', () => {
      return {
        NodeSDK: jest.fn().mockImplementation(() => {
          return {
            start: jest.fn(),
            shutdown: jest.fn().mockResolvedValue(undefined),
          };
        }),
      };
    });

    jest.doMock('@langfuse/otel', () => {
      return {
        LangfuseSpanProcessor: jest.fn().mockImplementation(() => {
          return {
            forceFlush: jest.fn().mockResolvedValue(undefined),
          };
        }),
      };
    });

    jest.doMock('@langfuse/tracing', () => {
      return {
        startObservation: jest.fn(),
        propagateAttributes: jest.fn().mockImplementation((attrs, cb) => cb()),
      };
    });

    // Require class under test after registering mock
    const { LangfuseIntegration: FreshLangfuseIntegration } = require('../src/infrastructure/langfuse.integration');

    testWorkspace = fs.mkdtempSync(path.join(os.tmpdir(), 'test-workspace-langfuse-'));
    // Create prompts directory and files
    const promptsDir = path.join(testWorkspace, 'prompts');
    fs.mkdirSync(promptsDir);
    fs.writeFileSync(path.join(promptsDir, 'planner.system.md'), 'Local planner system', 'utf8');
    fs.writeFileSync(path.join(promptsDir, 'planner.user.md'), 'Local planner user {{task}}', 'utf8');
    fs.writeFileSync(path.join(promptsDir, 'critique.system.md'), 'Local critique system', 'utf8');
    fs.writeFileSync(path.join(promptsDir, 'critique.user.md'), 'Local critique user', 'utf8');
    fs.writeFileSync(path.join(promptsDir, 'developer.system.md'), 'Local developer system', 'utf8');
    fs.writeFileSync(path.join(promptsDir, 'developer.user.md'), 'Local developer user', 'utf8');
    fs.writeFileSync(path.join(promptsDir, 'extractor.system.md'), 'Local extractor system', 'utf8');
    fs.writeFileSync(path.join(promptsDir, 'extractor.user.md'), 'Local extractor user', 'utf8');

    telemetry = new FreshLangfuseIntegration();
  });

  afterEach(() => {
    try {
      if (fs.existsSync(testWorkspace)) {
        fs.rmSync(testWorkspace, { recursive: true, force: true });
      }
    } catch (e) {
      // Ignore
    }
  });

  it('should fetch prompts successfully from Langfuse and compile them', async () => {
    // Mock successful fetch for all prompts
    mockGetPrompt.mockImplementation((key: string, version: any, options: any) => {
      return Promise.resolve({
        version: 2,
        prompt: `Mocked ${key} prompt`,
        compile: jest.fn().mockImplementation((vars: any) => {
          if (key === 'planner-user') {
            return `Mocked ${key} prompt: ${vars.task}`;
          }
          return `Mocked ${key} prompt`;
        }),
      });
    });

    await telemetry.preFetchPrompts(testWorkspace);

    // Verify system prompt lookup
    expect(telemetry.getPromptText('planner-system')).toBe('Mocked planner-system prompt');
    
    // Verify user prompt compilation
    expect(telemetry.compilePrompt('planner-user', { task: 'Code something' })).toBe('Mocked planner-user prompt: Code something');
  });

  it('should fall back to local prompts if Langfuse client throws an error', async () => {
    // Mock getPrompt failure
    mockGetPrompt.mockRejectedValue(new Error('Network Error'));

    await telemetry.preFetchPrompts(testWorkspace);

    // Verify system prompt fallback
    expect(telemetry.getPromptText('planner-system')).toBe('Local planner system');
    
    // Verify user prompt compilation fallback
    expect(telemetry.compilePrompt('planner-user', { task: 'Code something' })).toBe('Local planner user Code something');
  });
});
